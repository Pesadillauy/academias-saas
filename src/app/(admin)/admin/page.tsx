import {moderarMedio} from "@/acciones/social";
import {Verificaciones,Medios} from "@/componentes/red/Medios";
import {resolverAviso} from "@/acciones/red";
import Link from "next/link";
import { Encabezado, Tarjeta } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { pendientesAdmin } from "@/servicios/pendientes";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Admin" };

export default async function Metricas() {
  const supabase = await crearClienteServidor();
  const {data:avisos}=await supabase.from("red_avisos").select("id,destino,trabajo,motivo,perfiles!red_avisos_destino_fkey(nombre)").eq("resuelto",false).order("creado");
  const { data } = await supabase.rpc("metricas_admin");
  const m = (data ?? {}) as Record<string, number> & { ingresos?: Record<string, { bruto: number; plataforma: number }> };
  const tarjetas: [string, number | undefined][] = [
    ["Usuarios", m.usuarios], ["Academias", m.academias], ["Cursos publicados", m.cursos_publicados],
    ["Inscripciones activas", m.inscripciones], ["Suscripciones activas", m.suscripciones_activas],
  ];
  const pendientes = await pendientesAdmin(supabase);
  const cantidad = (t: string) => pendientes.find((p) => p.titulo === t)?.cantidad ?? 0;
  const total = pendientes.reduce((n, p) => n + p.cantidad, 0);
  return (
    <>
      <Encabezado titulo="Resumen" subtitulo={total ? `${total} ${total === 1 ? "cosa espera" : "cosas esperan"} tu decisión.` : "No hay nada esperando tu decisión."} />
      <div className="pendientes">
        {pendientes.map((p) => <Link key={p.titulo} href={p.href} data-hay={p.cantidad > 0 || undefined}><strong>{p.cantidad}</strong><span>{p.titulo}</span></Link>)}
      </div>

      {!!avisos?.length && (
        <section id="denuncias" className="revisar">
          <h2>Denuncias</h2>
          {avisos.map((a) => {
            const [, tipo, medio] = a.motivo.match(/^Revisar (historia|toma) ([0-9a-f-]{36})$/) ?? [];
            return (
              <article key={a.id}>
                <div><strong>{medio ? `Denunciaron una ${tipo}` : a.motivo}</strong><p>De {(a.perfiles as unknown as { nombre: string } | null)?.nombre || "un miembro"}{a.trabajo ? ", por un trabajo publicado" : medio ? "" : ", por su perfil"}</p></div>
                <div>
                  <Link className="boton-2" href={medio ? `/historias?tipo=${tipo}#medio-${medio}` : `/perfil/${a.destino}${a.trabajo ? "#trabajo-" + a.trabajo : ""}`}>Ver</Link>
                  {medio && <form action={moderarMedio}><input type="hidden" name="id" value={medio} /><button className="boton-2" name="op" value="borrar">Retirar {tipo}</button></form>}
                  <form action={resolverAviso}><input type="hidden" name="id" value={a.id} />{a.trabajo && <button className="boton-2" name="retirar" value="1">Retirar trabajo</button>}<button className="boton-2">Marcar resuelta</button></form>
                </div>
              </article>
            );
          })}
        </section>
      )}
      {cantidad("Historias y tomas") > 0 && <section id="historias" className="revisar"><h2>Historias y tomas por revisar</h2><Medios revision /></section>}
      <section id="verificaciones" className="revisar">
        {cantidad("Verificaciones") > 0 ? <><h2>Verificación profesional</h2><Verificaciones /></> : <details><summary>Verificaciones aprobadas</summary><Verificaciones /></details>}
      </section>

      <h2 className="mb-4 mt-10 font-display text-xl font-semibold">La plataforma en números</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {tarjetas.map(([t, v]) => <Tarjeta key={t} className="p-4"><p className="text-sm text-suave">{t}</p><p className="mt-1 text-2xl font-semibold">{v ?? 0}</p></Tarjeta>)}
      </div>
      <h2 className="mt-10 font-display text-xl font-semibold">Ingresos</h2>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {Object.entries(m.ingresos ?? {}).map(([moneda, v]) => (
          <Tarjeta key={moneda} className="p-5">
            <p className="text-sm text-suave">{moneda}</p>
            <p className="mt-1 text-2xl font-semibold">{formatearMonto({ centavos: v.plataforma, moneda })}</p>
            <p className="text-sm text-suave">para la plataforma, de {formatearMonto({ centavos: v.bruto, moneda })} cobrados</p>
          </Tarjeta>
        ))}
        {!Object.keys(m.ingresos ?? {}).length && <p className="text-sm text-suave">Todavía no hay cobros.</p>}
      </div>
    </>
  );
}

