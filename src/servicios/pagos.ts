import "server-only";
import {urlSitio} from "@/lib/rutas";
import { precioCurso, precioPlan } from "@/lib/precios";
import { firmaPrecio } from "@/dominio/local";
import { adaptadorPagos, proveedorParaMoneda, type EventoPago, type ProveedorPago } from "@/adaptadores/pagos";
import { calcularComision } from "@/dominio/comisiones/calcular";
import { formatearMonto } from "@/dominio/dinero";
import { env } from "@/lib/env";
import { crearClienteAdmin } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { despacharAvisos } from "@/servicios/avisos";
import { avisar } from "@/servicios/correo";
import { normalizarVendedor } from "@/dominio/vendedor";
import { procesarUnaVez, type RegistroEventos } from "@/servicios/idempotencia";

interface Orden { id: string; tipo: "curso" | "suscripcion" | "promocion" | "mentoria"; academia_id: string | null; moneda: string; monto_centavos: number; plan_id: string | null; curso_id: string | null }

export interface CompraPromocion { academiaId: string; cursoId: string | null; diarioCentavos: number; dias: number; moneda: string }
export interface CompraMentoria { id: string; inicio: string; pedido: string }

/** Lo que vende una academia: descuenta la comisión del plan y deja el neto en su billetera. */
const VENTAS = ["curso", "mentoria"];

/** Crea la orden (precio desde la DB) y devuelve la URL de pago del proveedor. */
export async function iniciarCheckout(entrada: { cursoId?: string; planId?: string; academiaId?: string; promocion?: CompraPromocion; mentoria?: CompraMentoria; visto: string }) {
  const supabase = await crearClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Tenés que ingresar para comprar");

  let orden: Orden;
  let precio:Awaited<ReturnType<typeof precioCurso>>;
  const revisar="El precio cambió. Revisá el importe actualizado antes de continuar.";
  let titulo: string;
  let intervalo: "mes" | "anio" | undefined;
  if (entrada.cursoId) {
    const { data: curso } = await supabase.from("cursos").select("titulo, moneda, precio_centavos").eq("id", entrada.cursoId).single();
    if (!curso) throw new Error("Curso no encontrado");
    precio=await precioCurso(curso);
    if(firmaPrecio(precio.cobro)!==entrada.visto)throw new Error(revisar);
    const proveedor = proveedorParaMoneda(curso.moneda);
    const { data, error } = await supabase.rpc("crear_orden_curso", { p_curso: entrada.cursoId, p_proveedor: proveedor });
    if (error) throw new Error(error.message);
    orden = data as Orden;
    titulo = curso.titulo;
  } else if (entrada.planId) {
    
    const { data: plan } = await supabase.from("planes").select("nombre, intervalo, planes_precios(moneda, monto_centavos, proveedor, activo)").eq("id", entrada.planId).single();
    if (!plan) throw new Error("Plan no encontrado");
    const tarifa=await precioPlan(plan.planes_precios);
    if(!tarifa||firmaPrecio(tarifa.cobro)!==entrada.visto)throw new Error(revisar);
    precio=tarifa;
    const moneda=precio.base.moneda;
    const { data, error } = await supabase.rpc("crear_orden_plan", {
      p_plan: entrada.planId, p_proveedor: proveedorParaMoneda(moneda), p_moneda: moneda, p_academia: entrada.academiaId ?? null,
    });
    if (error) throw new Error(error.message);
    orden = data as Orden;
    titulo = `Plan ${plan.nombre}`;
    intervalo = plan.intervalo;
  } else if (entrada.promocion) {
    const p = entrada.promocion;
    precio = await precioCurso({ precio_centavos: p.diarioCentavos * p.dias, moneda: p.moneda });
    if (firmaPrecio(precio.cobro) !== entrada.visto) throw new Error(revisar);
    const { data, error } = await supabase.rpc("crear_orden_promocion", {
      p_academia: p.academiaId, p_curso: p.cursoId, p_diario: p.diarioCentavos, p_dias: p.dias, p_proveedor: proveedorParaMoneda(p.moneda),
    });
    if (error) throw new Error(error.message);
    orden = data as Orden;
    titulo = `Publicidad por ${p.dias} días`;
  } else if (entrada.mentoria) {
    const { id, inicio, pedido } = entrada.mentoria;
    const { data: m } = await supabase.from("mentorias").select("moneda, precio_centavos, perfiles(nombre)").eq("id", id).maybeSingle();
    if (!m) throw new Error("Esta mentoría no está disponible");
    precio = await precioCurso(m);
    if (firmaPrecio(precio.cobro) !== entrada.visto) throw new Error(revisar);
    const { data, error } = await supabase.rpc("crear_orden_mentoria", { p_mentoria: id, p_inicio: inicio, p_proveedor: proveedorParaMoneda(m.moneda), p_pedido: pedido });
    if (error) throw new Error(error.message);
    orden = data as Orden;
    titulo = `Mentoría con ${(m.perfiles as unknown as { nombre: string | null } | null)?.nombre || "tu docente"}`;
  } else throw new Error("Nada para comprar");

  if(orden.moneda!==precio.base.moneda||orden.monto_centavos!==precio.base.centavos)throw new Error(revisar);
  // Sólo simulación. Las pasarelas reales conservan la tarifa contractual de la base.
  if(env.PROVEEDOR_PAGOS==="demo"&&precio.cambio){
    const {data,error}=await crearClienteAdmin().from("ordenes").update({moneda:precio.cobro.moneda,monto_centavos:precio.cobro.centavos})
      .eq("id",orden.id).eq("comprador_id",auth.user.id).eq("estado","pendiente").eq("proveedor","demo")
      .eq("moneda",precio.base.moneda).eq("monto_centavos",precio.base.centavos).select("id").single();
    if(error||!data)throw new Error(revisar);
    orden={...orden,moneda:precio.cobro.moneda,monto_centavos:precio.cobro.centavos};
  }
  const proveedor = proveedorParaMoneda(orden.moneda);
  const base = urlSitio("",env.NEXT_PUBLIC_SITIO_URL);
  const { idExterno, urlPago } = await adaptadorPagos(proveedor).crearCheckout({
    ordenId: orden.id, titulo, montoCentavos: orden.monto_centavos, moneda: orden.moneda, compradorEmail: auth.user.email,
    modalidad: orden.tipo === "suscripcion" ? "recurrente" : "unico", intervalo,
    urlExito: `${base}/checkout/retorno?orden=${orden.id}`, urlFallo: `${base}/checkout/retorno?orden=${orden.id}&fallo=1`,
    urlWebhook: `${base}/api/webhooks/pagos/${proveedor}`,
  });
  await crearClienteAdmin().from("ordenes").update({ id_externo_checkout: idExterno, url_checkout: urlPago }).eq("id", orden.id);
  return urlPago;
}

/** Registro de eventos en `eventos_webhook` (unique proveedor + id de evento). */
function registroEventos(proveedor: ProveedorPago, evento: EventoPago): RegistroEventos {
  const db = crearClienteAdmin();
  const fila = () => db.from("eventos_webhook");
  return {
    async registrar() {
      const { data: nuevo, error } = await fila()
        .upsert({ proveedor, id_evento_externo: evento.idEvento, tipo: evento.tipo, payload: evento.crudo as object }, { onConflict: "proveedor,id_evento_externo", ignoreDuplicates: true })
        .select("id")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (nuevo) return "nuevo";
      const { data: previo, error: errPrevio } = await fila().select("procesado_en").eq("proveedor", proveedor).eq("id_evento_externo", evento.idEvento).single();
      if (errPrevio) throw new Error(errPrevio.message);
      return previo.procesado_en ? "procesado" : "pendiente";
    },
    async terminar(fallo) {
      const { error } = await fila()
        .update(fallo ? { error: fallo } : { procesado_en: new Date().toISOString(), error: null })
        .eq("proveedor", proveedor).eq("id_evento_externo", evento.idEvento);
      if (error) throw new Error(error.message);
    },
  };
}

/** Verifica la firma, normaliza el evento y lo aplica una sola vez. */
export async function procesarWebhookPagos(proveedor: ProveedorPago, req: Request) {
  if((proveedor==="demo")!==(env.PROVEEDOR_PAGOS==="demo"))throw new Error("Proveedor no habilitado");
  const cuerpo = await req.text();
  const evento = await adaptadorPagos(proveedor).interpretarWebhook({ cuerpo, headers: req.headers, url: new URL(req.url) });
  return procesarUnaVez(registroEventos(proveedor, evento), () => aplicarEvento(proveedor, evento));
}

async function avisarCompra(ordenId: string) {
  const { data: o } = await crearClienteAdmin().from("ordenes").select("comprador_id, curso_id, moneda, monto_centavos, cursos(titulo), academias(datos_vendedor)").eq("id", ordenId).single();
  if (!o) return;
  const curso = (o.cursos as unknown as { titulo: string } | null)?.titulo ?? "tu curso";
  const v = normalizarVendedor((o.academias as unknown as { datos_vendedor: unknown } | null)?.datos_vendedor);
  await avisar(o.comprador_id, `compra-${ordenId}`, { tipo: "compra", curso, monto: formatearMonto({ centavos: o.monto_centavos, moneda: o.moneda }), vende: v ? [v.razon, v.identificacion, v.domicilio, v.correo].join(", ") : undefined, ruta: `/aula/${o.curso_id}` });
}

async function avisarMentoria(ordenId: string) {
  despacharAvisos();
  const { data } = await crearClienteAdmin().from("mentoria_reservas").select("id, estado, inicia_en, docente_id, alumno_id, docente:perfiles!docente_id(nombre), alumno:perfiles!alumno_id(nombre)").eq("orden_id", ordenId).maybeSingle();
  const r = data as unknown as { id: string; estado: string; inicia_en: string; docente_id: string; alumno_id: string; docente: { nombre: string | null } | null; alumno: { nombre: string | null } | null } | null;
  if (!r) return;
  const cuando = new Date(r.inicia_en).toLocaleString("es-UY", { dateStyle: "full", timeStyle: "short", timeZone: "America/Montevideo" }) + " (hora de Uruguay)";
  const confirmada = r.estado === "confirmada", ruta = `/mentorias/${r.id}`;
  await avisar(r.alumno_id, `mentoria-${r.id}`, { tipo: "mentoria", para: "alumno", confirmada, con: r.docente?.nombre || "tu docente", cuando, ruta });
  if (confirmada) await avisar(r.docente_id, `mentoria-docente-${r.id}`, { tipo: "mentoria", para: "docente", confirmada, con: r.alumno?.nombre || "un alumno", cuando, ruta });
}

async function aplicarEvento(proveedor: ProveedorPago, ev: EventoPago) {
  const db = crearClienteAdmin();
  if (ev.tipo === "pago_aprobado" && ev.ordenId) {
    const { data: orden } = await db.from("ordenes").select("id, tipo, academia_id, moneda, monto_centavos, proveedor").eq("id", ev.ordenId).single();
    if (!orden || orden.proveedor!==proveedor) throw new Error("Orden no disponible para este proveedor");
    let bps = 0;
    const venta = VENTAS.includes(orden.tipo);
    if (venta && orden.academia_id) {
      const { data: ac } = await db.from("academias").select("planes(comision_bps)").eq("id", orden.academia_id).single();
      const plan = ac?.planes as unknown as { comision_bps: number } | null;
      if (!plan) throw new Error("No se pudo leer la comisión del plan");
      bps = plan.comision_bps;
    }
    const monto = ev.montoCentavos ?? orden.monto_centavos;
    const c = venta
      ? calcularComision({ brutoCentavos: monto, comisionPlanBps: bps, comisionProveedorCentavos: ev.comisionProveedorCentavos ?? 0 })
      : { comisionProveedorCentavos: ev.comisionProveedorCentavos ?? 0, comisionPlataformaCentavos: monto, netoCreadorCentavos: 0, comisionBpsAplicada: 10000 };
    const { error } = await db.rpc("aplicar_pago_aprobado", {
      p_orden: orden.id, p_id_pago: ev.idPagoExterno ?? ev.idEvento, p_monto: monto, p_moneda: ev.moneda ?? orden.moneda,
      p_comision_proveedor: c.comisionProveedorCentavos, p_comision_plataforma: c.comisionPlataformaCentavos,
      p_neto: c.netoCreadorCentavos, p_bps: c.comisionBpsAplicada, p_id_suscripcion: ev.idSuscripcionExterna ?? null,
      p_periodo_fin: ev.periodoFin ?? null, p_payload: ev.crudo as object,
    });
    if (error) throw new Error(error.message);
    if (orden.tipo === "curso") await avisarCompra(orden.id);
    if (orden.tipo === "mentoria") await avisarMentoria(orden.id);
  } else if ((ev.tipo === "reembolso" || ev.tipo === "contracargo") && ev.idPagoExterno) {
    const { error } = await db.rpc("aplicar_reembolso", { p_proveedor: proveedor, p_id_pago: ev.idPagoExterno, p_payload: ev.crudo as object, p_tipo: ev.tipo });
    if (error) throw new Error(error.message);
  } else if (ev.tipo === "suscripcion_actualizada" && ev.idSuscripcionExterna && ev.estadoSuscripcion) {
    const { error } = await db.rpc("actualizar_suscripcion", {
      p_proveedor: proveedor, p_id_externo: ev.idSuscripcionExterna, p_estado: ev.estadoSuscripcion, p_periodo_fin: ev.periodoFin ?? null,
    });
    if (error) throw new Error(error.message);
  } else if (ev.tipo === "pago_rechazado" && ev.ordenId) {
    await db.from("ordenes").update({ estado: "fallida" }).eq("id", ev.ordenId).eq("estado", "pendiente");
  }
}
