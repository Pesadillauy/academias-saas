import Link from "@/componentes/ui/Enlace";
import { anularInvitacion } from "@/acciones/admin";
import { Avisos } from "@/componentes/creador/Avisos";
import { Boton, Encabezado, Etiqueta, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { resumenInvitaciones, type Invitacion } from "@/dominio/invitaciones";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Invitaciones" };

type Persona = { nombre: string } | null;
type Fila = Invitacion & { invitado: string; anfitrion: string; creado: string; quien: Persona; llego: Persona; academias: { nombre: string; slug: string } | null };
const fecha = (f: string) => new Date(f).toLocaleString("es-UY", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Montevideo" });

export default async function InvitacionesAdmin({ searchParams }: PageProps<"/admin/invitaciones">) {
  const sp = await searchParams;
  const db = await crearClienteServidor();
  const { data } = await db.from("invitaciones")
    .select("invitado,anfitrion,creado,sumo_en,academia_en,anulada,quien:perfiles!invitaciones_anfitrion_fkey(nombre),llego:perfiles!invitaciones_invitado_fkey(nombre),academias(nombre,slug)")
    .order("creado", { ascending: false }).limit(500).returns<Fila[]>();
  const grupos = [...Map.groupBy(data ?? [], (f) => f.anfitrion)].map(([id, filas]) => ({ id, filas, ...resumenInvitaciones(filas) })).sort((a, b) => b.puntos - a.puntos);
  return (
    <>
      <Encabezado titulo="Invitaciones" subtitulo="Quién trae gente. Muchas altas seguidas de una misma persona pueden ser cuentas falsas: anularlas descuenta los puntos." />
      <Avisos sp={sp} />
      {!grupos.length && <Vacio titulo="Todavía no llegó nadie por invitación" texto="Cuando alguien se registre con el enlace de otra persona, aparece acá." />}
      <div className="space-y-2">
        {grupos.map((g) => (
          <Tarjeta key={g.id} className="p-4">
            <p className="font-medium"><Link className="hover:underline" href={"/perfil/" + g.id}>{g.filas[0].quien?.nombre || "Miembro"}</Link></p>
            <p className="text-sm text-suave">{g.personas} {g.personas === 1 ? "persona" : "personas"} · {g.academias} {g.academias === 1 ? "academia" : "academias"} · {g.enCamino} en camino · {g.puntos} puntos</p>
            <details className="mt-2">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm underline">Ver a quiénes invitó</summary>
              <ul className="divide-y divide-borde text-sm">
                {g.filas.map((f) => (
                  <li key={f.invitado} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span><Link className="font-medium hover:underline" href={"/perfil/" + f.invitado}>{f.llego?.nombre || "Miembro"}</Link> <span className="text-suave">{fecha(f.creado)}{f.academias && ` · ${f.academias.nombre}`}</span></span>
                    <span className="flex items-center gap-2">
                      {f.anulada ? <Etiqueta color="rojo">Anulada</Etiqueta> : <>
                        <Etiqueta color={f.sumo_en ? "verde" : "stone"}>{f.sumo_en ? "Participa" : "Se registró"}</Etiqueta>
                        <form action={anularInvitacion}><input type="hidden" name="invitado" value={f.invitado} /><Boton variante="secundario" className="min-h-11 px-3 text-xs">Anular</Boton></form>
                      </>}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
