import Link from "@/componentes/ui/Enlace";
import type { ReactNode } from "react";
import { Avatar } from "@/componentes/ui/Avatar";
import type { Ficha } from "@/dominio/ficha";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section><h2 className="font-display text-xl font-semibold">{titulo}</h2><div className="mt-4">{children}</div></section>;
}

/** Lo que trae el curso, contado de sus módulos: no lo escribe el docente. */
export function EnNumeros({ modulos, requisitos, certificado }: { modulos: number; requisitos: string[]; certificado: boolean }) {
  const contar = (...tipos: string[]) => requisitos.filter((t) => tipos.includes(t)).length;
  const datos = ([
    [modulos, "módulo", "módulos"],
    [contar("entrega_multimedia", "revision_docente"), "práctica corregida por docentes", "prácticas corregidas por docentes"],
    [contar("asistencia_vivo"), "clase en vivo", "clases en vivo"],
    [contar("quiz"), "quiz para medir tu avance", "quizzes para medir tu avance"],
    [certificado ? 1 : 0, "certificado verificable", ""],
  ] as const).filter(([n]) => n > 0);
  if (datos.length < 3) return null;
  return (
    <ul className="flex flex-wrap gap-x-10 gap-y-5">
      {datos.map(([n, uno, varios]) => (
        <li key={uno} className="max-w-36"><span className="block font-display text-4xl font-bold text-secundario">{n}</span><span className="text-sm text-suave">{n === 1 ? uno : varios}</span></li>
      ))}
    </ul>
  );
}

function Lista({ items, marca }: { items: string[]; marca: string }) {
  return <ul className="space-y-2.5">{items.map((t) => <li key={t} className="flex gap-3 leading-relaxed"><span aria-hidden className="font-semibold text-secundario">{marca}</span><span className="min-w-0 [overflow-wrap:anywhere]">{t}</span></li>)}</ul>;
}

export function ParaQuien({ ficha }: { ficha: Ficha }) {
  return (
    <>
      {ficha.logros.length > 0 && <Seccion titulo="Qué vas a lograr"><Lista items={ficha.logros} marca="✓" /></Seccion>}
      {ficha.para_quien.length > 0 && <Seccion titulo="Este curso es para vos si"><Lista items={ficha.para_quien} marca="•" /></Seccion>}
    </>
  );
}

export function AntesDeEmpezar({ ficha }: { ficha: Ficha }) {
  return (
    <>
      {ficha.materiales.length > 0 && <Seccion titulo="Qué necesitás tener"><Lista items={ficha.materiales} marca="•" /></Seccion>}
      {ficha.preguntas.length > 0 && (
        <Seccion titulo="Preguntas frecuentes">
          <div className="divide-y divide-borde rounded-xl border border-borde bg-tarjeta">
            {ficha.preguntas.map((p) => (
              <details key={p.pregunta} className="px-4">
                <summary className="cursor-pointer py-3.5 font-medium">{p.pregunta}</summary>
                <p className="whitespace-pre-line pb-4 text-sm leading-relaxed text-suave">{p.respuesta}</p>
              </details>
            ))}
          </div>
        </Seccion>
      )}
    </>
  );
}

export interface Docente { id: string; nombre: string | null; usuario: string | null; avatar_url: string | null; bio: string | null; oficio: string | null; experiencia: number | null; puntos_reputacion: number }

/** Quién enseña y sus últimos trabajos. Los trabajos son de la comunidad: la base los muestra solo con cuenta. */
export async function QuienEnsena({ docente: d }: { docente: Docente }) {
  const db = await crearClienteServidor();
  const { data } = await db.from("trabajos").select("id, texto").eq("autor", d.id).order("creado", { ascending: false }).limit(6);
  const { data: fotos } = data?.length ? await db.storage.from("trabajos").createSignedUrls(data.map((t) => `${d.id}/${t.id}.webp`), 3600) : { data: null };
  const trabajos = (data ?? []).map((t, i) => ({ ...t, foto: fotos?.[i]?.signedUrl })).filter((t) => t.foto);
  const perfil = `/perfil/${encodeURIComponent(d.usuario || d.id)}`;
  const detalle = [d.oficio, d.experiencia ? `${d.experiencia} ${d.experiencia === 1 ? "año" : "años"} de experiencia` : null, d.puntos_reputacion > 0 ? `${d.puntos_reputacion} puntos de reputación` : null].filter(Boolean).join(" · ");
  return (
    <Seccion titulo="Quién enseña">
      <Link href={perfil} className="flex items-center gap-4">
        <Avatar nombre={d.nombre || "Docente"} foto={d.avatar_url} t={64} />
        <span className="min-w-0"><span className="block text-lg font-semibold">{d.nombre || "Docente"}</span>{detalle && <span className="block text-sm text-suave">{detalle}</span>}</span>
      </Link>
      {d.bio && <p className="mt-4 whitespace-pre-line leading-relaxed">{d.bio}</p>}
      {trabajos.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-1.5">
          {trabajos.map((t) => (
            <li key={t.id}><Link href={`/trabajo/${t.id}`} className="block aspect-square overflow-hidden rounded-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={t.foto!} alt={t.texto} loading="lazy" className="h-full w-full object-cover" />
            </Link></li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}
