import Link from "@/componentes/ui/Enlace";
import { notFound, redirect } from "next/navigation";
import { cancelarMentoria, corregirTrabajo, moverMentoria } from "@/acciones/mentoria";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { ElegirHorario } from "@/componentes/mentoria/ElegirHorario";
import { Hora } from "@/componentes/mentoria/Hora";
import { Trabajo } from "@/componentes/mentoria/SubirTrabajo";
import "@/componentes/mentoria/mentoria.css";
import { Avatar } from "@/componentes/ui/Avatar";
import { AreaTexto, BotonLink, Campo, Etiqueta, Input, Tarjeta } from "@/componentes/ui/basicos";
import { importe } from "@/dominio/local";
import { aTiempo, puedeCancelar, docenteAusente, ETIQUETA, situacion } from "@/dominio/mentoria";
import { conBase } from "@/lib/rutas";
import { archivosReserva, huecos, reservaPorId } from "@/lib/mentorias";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";

export const metadata = { title: "Tu mentoría", robots: { index: false } };

export default async function ReservaMentoria({ params, searchParams }: PageProps<"/mentorias/[reserva]">) {
  const { reserva: id } = await params, sp = await searchParams;
  const db = await crearClienteServidor();
  const user = await usuarioActual();
  if (!user) redirect(`/ingresar?siguiente=/mentorias/${id}`);
  const r = await reservaPorId(db, id, user.id);
  if (!r) notFound();
  const docente = r.docente_id === user.id, otro = docente ? r.alumno : r.docente;
  const ahora = new Date().getTime(), s = situacion(r, ahora);
  const paga = ["proxima", "abierta", "terminada", "sin_horario"].includes(s);
  const empezo = r.estado === "confirmada" && ahora >= Date.parse(r.inicia_en);
  const mover = !docente && (s === "sin_horario" || aTiempo(r, ahora));
  const cancelar = !docente && puedeCancelar(r, ahora);
  const [archivos, libres] = await Promise.all([paga || r.devolucion ? archivosReserva(db, id) : [], mover ? huecos(db, { reserva: id }) : []]);
  const editar = !docente && (s === "proxima" || s === "abierta" || s === "sin_horario") && (s === "sin_horario" || Date.parse(r.termina_en) > ahora);
  const quien = otro?.nombre || (docente ? "Tu alumno" : "Tu docente");
  const oculto = <input type="hidden" name="reserva" value={id} />;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <Link href={docente ? "/panel/mentorias" : "/mentorias"} className="mb-4 inline-block text-sm underline">{docente ? "Volver a mis mentorías" : "Todas mis mentorías"}</Link>
      <Avisos sp={sp} />
      <Tarjeta className="p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar nombre={quien} foto={otro?.avatar_url} t={56} />
          <div className="min-w-0 flex-1 basis-48">
            <h1 className="font-display text-xl font-semibold">Mentoría con <Link className="hover:underline" href={`/perfil/${otro?.usuario || otro?.id}`}>{quien}</Link></h1>
            {s !== "sin_horario" && <p className="mt-1 text-suave"><Hora inicio={r.inicia_en} fin={r.termina_en} /></p>}
          </div>
          <Etiqueta color={ETIQUETA[s][1]}>{ETIQUETA[s][0]}</Etiqueta>
        </div>
        {r.ordenes && !docente && <p className="mt-3 text-sm text-suave">Total: {importe({ centavos: Number(r.ordenes.monto_centavos), moneda: r.ordenes.moneda })}</p>}
        {r.motivo && s !== "abierta" && s !== "proxima" && <p className="mt-3 text-sm">Motivo: {r.motivo}</p>}
        {s === "por_pagar" && !docente && r.ordenes?.url_checkout && <a href={conBase(r.ordenes.url_checkout)} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primario px-5 text-sm font-medium text-sobre-primario">Terminar el pago</a>}
        {s === "por_pagar" && docente && <p className="mt-3 text-sm text-suave">Está pagando. Si no termina en 30 minutos, el horario se libera solo.</p>}
        {s === "vencida" && !docente && <p className="mt-3 text-sm text-suave">El horario se liberó porque no llegó el pago. Si ya pagaste, puede tardar unos minutos en confirmarse.</p>}
        {(s === "proxima" || s === "abierta") && (
          <div className="mt-5">
            {s === "abierta" ? <BotonLink href={`/mentorias/${id}/sala`} className="min-h-12 w-full text-base">Entrar a la videollamada</BotonLink>
              : <p className="text-sm text-suave">El botón para entrar aparece acá 10 minutos antes.</p>}
          </div>
        )}
        {s === "por_devolver" && <p className="mt-3 text-sm text-suave">{docente ? "Se le devuelve el dinero a tu alumno y se descuenta de tu billetera." : "Te devolvemos el total por el mismo medio de pago. Lo que tarda en acreditarse depende de tu banco."}</p>}
      </Tarjeta>

      {!docente && s === "sin_horario" && (
        <Tarjeta className="p-5">
          <h2 className="mb-4 font-semibold">Elegí otro horario</h2>
          <form action={moverMentoria} className="space-y-4">{oculto}<ElegirHorario inicios={libres} />{libres.length > 0 && <BotonEnvio>Confirmar horario</BotonEnvio>}</form>
        </Tarjeta>
      )}

      {r.devolucion && <Tarjeta className="p-5"><h2 className="font-semibold">Corrección por escrito</h2><p className="mt-3 whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{r.devolucion}</p></Tarjeta>}

      {paga && (r.pedido || archivos.length > 0 || editar || docente) && (
        <Tarjeta className="space-y-4 p-5">
          <h2 className="font-semibold">El trabajo a corregir</h2>
          {r.pedido && <p className="whitespace-pre-line leading-relaxed [overflow-wrap:anywhere]">{r.pedido}</p>}
          {docente && !archivos.length && <p className="text-sm text-suave">Todavía no subió fotos ni videos.</p>}
          {(archivos.length > 0 || editar) && <Trabajo reserva={id} archivos={archivos} editar={editar} />}
        </Tarjeta>
      )}

      {docente && empezo && (
        <Tarjeta className="p-5">
          <form action={corregirTrabajo} className="space-y-4">
            {oculto}
            <Campo etiqueta={r.devolucion ? "Cambiar la corrección" : "Dejale la corrección por escrito"} ayuda="Qué hizo bien, qué mejorar y qué practicar. Le queda guardada."><AreaTexto name="texto" required minLength={3} maxLength={4000} rows={6} defaultValue={r.devolucion ?? ""} /></Campo>
            <BotonEnvio textoCargando="Enviando…">{r.devolucion ? "Guardar" : "Enviar corrección"}</BotonEnvio>
          </form>
        </Tarjeta>
      )}

      {!docente && docenteAusente(r, ahora) && (
        <Tarjeta className="p-5">
          <h2 className="font-semibold">¿Tu docente no entró?</h2>
          <p className="mt-1 text-sm text-suave">Podés pedir la devolución del total. Si preferís seguir esperando, la sala queda abierta hasta 15 minutos después del final.</p>
          <form action={cancelarMentoria} className="mt-4">{oculto}<BotonEnvio variante="secundario" textoCargando="Pidiendo…">Pedir mi dinero</BotonEnvio></form>
        </Tarjeta>
      )}
      {cancelar && (
        <details className="rounded-xl border border-borde bg-tarjeta p-5">
          <summary className="cursor-pointer font-medium">{mover ? "Cambiar el horario o cancelar" : "Cancelar la mentoría"}</summary>
          {mover && <form action={moverMentoria} className="mt-5 space-y-4">{oculto}<ElegirHorario inicios={libres} />{libres.length > 0 && <BotonEnvio>Cambiar horario</BotonEnvio>}</form>}
          <form action={cancelarMentoria} className="mt-6 border-t border-borde pt-5">{oculto}<p className="mb-3 text-sm text-suave">Si cancelás antes de que empiece te devolvemos el total.</p><BotonEnvio variante="peligro" textoCargando="Cancelando…">Cancelar y recuperar mi dinero</BotonEnvio></form>
        </details>
      )}
      {!docente && (s === "sin_horario" || s === "por_pagar") && (
        <form action={cancelarMentoria}>{oculto}<BotonEnvio variante="secundario" textoCargando="Cancelando…">{s === "sin_horario" ? "Prefiero que me devuelvan el dinero" : "Cancelar la reserva"}</BotonEnvio></form>
      )}
      {!docente && s === "proxima" && !mover && <p className="text-sm text-suave">Faltan menos de 24 horas, así que ya no se puede cambiar el horario.</p>}
      {docente && r.estado === "confirmada" && Date.parse(r.termina_en) > ahora && !(r.docente_entro_en && r.alumno_entro_en) && (
        <details className="rounded-xl border border-borde bg-tarjeta p-5">
          <summary className="cursor-pointer font-medium">No puedo en este horario</summary>
          <form action={cancelarMentoria} className="mt-4 space-y-4">{oculto}<Campo etiqueta="Contale por qué" ayuda="Va a poder elegir otro horario o pedir su dinero."><Input name="motivo" maxLength={300} /></Campo><BotonEnvio variante="peligro" textoCargando="Cancelando…">Cancelar este horario</BotonEnvio></form>
        </details>
      )}
    </div>
  );
}
