import {moderarMedio} from "@/acciones/social";import {Verificaciones,Medios} from "@/componentes/red/Medios";
import {resolverAviso} from "@/acciones/red";
import Link from "next/link";
import { Encabezado, Tarjeta } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Admin" };

export default async function Metricas() {
  const supabase = await crearClienteServidor();
  const {data:avisos}=await supabase.from("red_avisos").select("id,destino,trabajo,motivo").eq("resuelto",false).order("creado");
  const { data } = await supabase.rpc("metricas_admin");
  const m = (data ?? {}) as Record<string, number> & { ingresos?: Record<string, { bruto: number; plataforma: number }> };
  const tarjetas: [string, number | undefined][] = [
    ["Usuarios", m.usuarios], ["Academias", m.academias], ["Cursos publicados", m.cursos_publicados], ["Cursos en revisión", m.cursos_en_revision],
    ["Inscripciones activas", m.inscripciones], ["Entregas pendientes", m.entregas_pendientes], ["Suscripciones activas", m.suscripciones_activas], ["Liquidaciones pendientes", m.liquidaciones_pendientes],
  ];
  return (
    <>
      <Encabezado titulo="Métricas globales" /><details className="postRed"><summary>Verificación profesional</summary><Verificaciones/></details><details className="postRed"><summary>Revisar historias y tomas</summary><Medios revision/></details>{avisos?.filter(a=>/^Revisar (historia|toma) [0-9a-f-]{36}$/.test(a.motivo)).map(a=><form key={a.id} action={moderarMedio} className="redTabs"><Link href={"/historias?tipo="+a.motivo.split(" ")[1]+"#medio-"+a.motivo.split(" ")[2]}>Ver material denunciado</Link><input type="hidden" name="id" value={a.motivo.split(" ")[2]}/><button name="op" value="borrar">Retirar material</button></form>)}{avisos?.map(a=><form key={a.id} className="redTabs" action={resolverAviso}><Link href={"/perfil/"+a.destino+(a.trabajo?"#trabajo-"+a.trabajo:"")}>{a.motivo} · Ver perfil</Link><input type="hidden" name="id" value={a.id}/><button>Resolver</button>{a.trabajo&&<button name="retirar" value="1">Retirar publicación</button>}</form>)}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tarjetas.map(([t, v]) => <Tarjeta key={t} className="p-5"><p className="text-sm text-suave">{t}</p><p className="mt-1 text-3xl font-semibold">{v ?? 0}</p></Tarjeta>)}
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

