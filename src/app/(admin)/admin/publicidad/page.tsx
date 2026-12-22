import { guardarReglasPublicidad, retirarPromocion } from "@/acciones/publicidad";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { Campo, Encabezado, Input, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import type { Lugar } from "@/dominio/publicidad";
import { reglasPublicidad, resultadosPublicidad } from "@/lib/publicidad";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Publicidad" };

interface Fila { id: string; academia_id: string; curso_id: string | null; origen: "pago" | "fundador"; monto_diario_centavos: number | null; termina_en: string; academias: { nombre: string } | null; cursos: { titulo: string } | null }

export default async function PublicidadAdmin({ searchParams }: PageProps<"/admin/publicidad">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const reglas = await reglasPublicidad();
  if (!reglas) return <><Encabezado titulo="Publicidad" /><Vacio titulo="Falta aplicar la migración 0015 en Supabase" /></>;
  const [{ data: ps }, { data: lg }, { count: fundadores }, resultados] = await Promise.all([
    db.from("promociones").select("id, academia_id, curso_id, origen, monto_diario_centavos, termina_en, academias(nombre), cursos(titulo)").eq("estado", "activa").gt("termina_en", new Date().toISOString()).order("creado_en"),
    db.rpc("puja_publicidad"),
    db.from("promociones").select("id", { count: "exact", head: true }).eq("origen", "fundador"),
    resultadosPublicidad(),
  ]);
  const lugares = (lg ?? []) as Lugar[];
  const enPagina = (p: Fila) => lugares.some((l) => l.academia_id === p.academia_id && l.curso_id === p.curso_id);
  const resultado = (p: Fila) => resultados.find((r) => r.academia_id === p.academia_id && r.curso_id === p.curso_id);
  const filas = ((ps ?? []) as unknown as Fila[]).sort((a, b) => Number(enPagina(b)) - Number(enPagina(a)));
  const $ = (c: number) => importe({ centavos: Number(c), moneda: reglas.moneda });
  const pesos = (c: number) => String(Number(c) / 100);

  return (
    <>
      <Encabezado titulo="Publicidad" subtitulo="En cada visita se reparten los lugares según la inversión, los gustos de quien mira y cómo responde la gente. Los pagos son ingreso de la plataforma." />
      <Avisos sp={sp} />

      <h2 className="mb-3 font-semibold">Activas hoy ({filas.length})</h2>
      <div className="space-y-2">
        {filas.length === 0 && <Vacio titulo="No hay promociones activas" />}
        {filas.map((p) => (
          <Tarjeta key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div className="min-w-0">
              <p className="break-words font-medium">{p.cursos?.titulo ?? "Academia completa"} · {p.academias?.nombre}</p>
              <p className="text-suave">{p.origen === "fundador" ? "Gratis por fundador" : `${$(p.monto_diario_centavos!)} por día`} · hasta el {new Date(p.termina_en).toLocaleDateString("es-UY", { timeZone: "America/Montevideo" })}{!enPagina(p) && " · hoy sin lugar"}</p>
              {resultado(p) && <p className="mt-1">Últimos 30 días: {resultado(p)!.vistas} vistas y {resultado(p)!.toques} toques de personas con cuenta</p>}
            </div>
            <form action={retirarPromocion}><input type="hidden" name="id" value={p.id} /><BotonEnvio variante="secundario" textoCargando="…">Retirar</BotonEnvio></form>
          </Tarjeta>
        ))}
      </div>
      {filas.length > 0 && <p className="mt-2 text-sm text-suave">Retirar no devuelve el dinero: el reembolso se hace desde el medio de pago.</p>}

      <h2 className="mb-3 mt-10 font-semibold">Reglas</h2>
      <Tarjeta className="p-5">
        <form action={guardarReglasPublicidad} className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-center gap-3 text-sm font-medium sm:col-span-2"><input type="checkbox" name="venta_activa" defaultChecked={reglas.venta_activa} className="size-4 accent-electrico" />Vender publicidad</label>
          <Campo etiqueta={`Mínimo por día (${reglas.moneda})`}><Input name="minimo_diario_centavos" inputMode="decimal" required defaultValue={pesos(reglas.minimo_diario_centavos)} /></Campo>
          <Campo etiqueta={`Máximo por día (${reglas.moneda})`}><Input name="maximo_diario_centavos" inputMode="decimal" required defaultValue={pesos(reglas.maximo_diario_centavos)} /></Campo>
          <Campo etiqueta="Días mínimos"><Input name="dias_minimos" type="number" min={1} max={365} required defaultValue={reglas.dias_minimos} /></Campo>
          <Campo etiqueta="Días máximos"><Input name="dias_maximos" type="number" min={1} max={365} required defaultValue={reglas.dias_maximos} /></Campo>
          <Campo etiqueta="Lugares a la vez" ayuda="Cuántos anuncios se reparten las visitas. Lo pagado siempre entra; los fundadores usan los lugares libres y rotan cada día si no entran todos."><Input name="lugares" type="number" min={1} max={50} required defaultValue={reglas.lugares} /></Campo>
          <Campo etiqueta="Cuántas academias fundadoras entran gratis" ayuda={`Ya entraron ${fundadores ?? 0}.`}><Input name="fundadores_cupo" type="number" min={0} required defaultValue={reglas.fundadores_cupo} /></Campo>
          <Campo etiqueta="Días gratis por fundador" ayuda="Corren desde su primer curso publicado. Cambiarlo no afecta a quien ya entró."><Input name="fundadores_dias" type="number" min={1} max={730} required defaultValue={reglas.fundadores_dias} /></Campo>
          <Campo etiqueta={`Un fundador rinde como una inversión diaria de (${reglas.moneda})`} ayuda="Define cuántas veces aparecen los fundadores frente a los anuncios pagos."><Input name="fundador_equivale_centavos" inputMode="decimal" required defaultValue={pesos(reglas.fundador_equivale_centavos)} /></Campo>
          <div className="sm:col-span-2"><BotonEnvio>Guardar reglas</BotonEnvio></div>
        </form>
      </Tarjeta>
    </>
  );
}
