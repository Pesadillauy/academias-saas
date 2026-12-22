import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { adaptadorVivo } from "@/adaptadores/vivo";
import { Llamada } from "@/componentes/mentoria/Llamada";
import { Trabajo } from "@/componentes/mentoria/SubirTrabajo";
import "@/componentes/mentoria/mentoria.css";
import { cierreSala, situacion } from "@/dominio/mentoria";
import { env } from "@/lib/env";
import { archivosReserva, reservaPorId } from "@/lib/mentorias";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Videollamada", robots: { index: false } };

/** Sala privada para dos. Con Daily configurado usa su sala; si no, la conexión va directa entre los dispositivos. */
export default async function SalaMentoria({ params }: PageProps<"/mentorias/[reserva]/sala">) {
  const { reserva: id } = await params;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect(`/ingresar?siguiente=/mentorias/${id}/sala`);
  const r = await reservaPorId(db, id, user.id);
  if (!r) notFound();
  if (situacion(r, new Date().getTime()) !== "abierta") redirect(`/mentorias/${id}`);
  const docente = r.docente_id === user.id;
  const con = (docente ? r.alumno : r.docente)?.nombre || (docente ? "tu alumno" : "tu docente");
  const archivos = await archivosReserva(db, id);

  let externa: string | null = null;
  if (env.PROVEEDOR_VIVO === "daily") {
    const { error } = await db.rpc("mentoria_entrar", { p_reserva: id });
    if (error) redirect(`/mentorias/${id}?error=${encodeURIComponent(error.message)}`);
    const vivo = adaptadorVivo(), expiraEn = new Date(cierreSala(r));
    // Con el horario en el nombre: si se cambió, no se reusa una sala que ya venció.
    const sala = await vivo.crearSala({ sesionId: `${id}-${Date.parse(r.inicia_en) / 1000}`, capacidad: 2, grabar: false, expiraEn });
    const t = await vivo.tokenParticipante({ sala: sala.idExterno, perfilId: user.id, nombre: (docente ? r.docente : r.alumno)?.nombre || "Participante", esAnfitrion: docente, grabar: false, expiraEn });
    externa = t.token ? `${t.url}?t=${t.token}` : t.url;
  }
  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl font-semibold">Mentoría con {con}</h1>
        <Link href={`/mentorias/${id}`} className="text-sm underline">{docente ? "Escribir la corrección" : "Volver a la reserva"}</Link>
      </div>
      <div className={archivos.length || r.pedido ? "mentoria-sala" : undefined}>
        {externa ? <iframe src={externa} title="Videollamada" allow="camera; microphone; fullscreen; display-capture; autoplay" className="h-[75vh] w-full rounded-xl border border-borde bg-black" /> : <Llamada reserva={id} con={con} />}
        {(archivos.length > 0 || r.pedido) && (
          <aside className="mt-5 space-y-3 min-[900px]:mt-0">
            <h2 className="font-semibold">El trabajo a corregir</h2>
            {r.pedido && <p className="whitespace-pre-line text-sm [overflow-wrap:anywhere]">{r.pedido}</p>}
            <Trabajo reserva={id} archivos={archivos} editar={false} />
          </aside>
        )}
      </div>
    </div>
  );
}
