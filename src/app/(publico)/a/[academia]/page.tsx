import type { Metadata } from "next";
import Link from "@/componentes/ui/Enlace";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { metadatosPublicos } from "@/lib/seo";
import { GrillaCursos } from "@/componentes/catalogo/TarjetaCurso";
import { Denunciar } from "@/componentes/cuidado/Denunciar";
import { Instagram } from "@/componentes/perfil/Instagram";
import { Local } from "@/componentes/perfil/Local";
import { TarjetaMentoria } from "@/componentes/mentoria/TarjetaMentoria";
import "@/componentes/mentoria/mentoria.css";
import { Redes } from "@/componentes/perfil/Redes";
import { CabeceraPerfil } from "@/componentes/tema/CabeceraPerfil";
import { ProveedorTema } from "@/componentes/tema/ProveedorTema";
import { Vacio } from "@/componentes/ui/basicos";
import { normalizarEstilo, SECCIONES_ACADEMIA, seccionesVisibles } from "@/dominio/estilo";
import { comoLlegar, normalizarLocal } from "@/dominio/ficha-local";
import { enlacesRedes, vitrinaInstagram } from "@/dominio/redes";
import { ofertasMentoria } from "@/lib/mentorias";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { enlaceReserva } from "@/lib/turnos";
import { BotonTurno } from "@/componentes/turnos/BotonTurno";
import { SELECT_TARJETA, type CursoTarjeta } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

const cargar = cache(async (slug: string) => {
  const supabase = await crearClienteServidor();
  return (await supabase.from("academias").select("id, nombre, descripcion, logo_url, portada_url, tema, redes, verificada, tipo, ejemplo, academias_rubros(rubros(*))").eq("slug", slug).maybeSingle()).data;
});

export async function generateMetadata({ params }: PageProps<"/a/[academia]">): Promise<Metadata> {
  const { academia: slug } = await params;
  const a = await cargar(slug);
  if (!a) return {};
  return { ...metadatosPublicos({ titulo: a.nombre, descripcion: a.descripcion || `Cursos y clases en vivo de ${a.nombre} en PulsoLook.`, ruta: `/a/${slug}`, imagen: a.portada_url }), ...(a.ejemplo && { robots: { index: false } }) };
}

interface Vivo { id: string; titulo: string; inicia_en: string; estado: string; cursos: { slug: string; titulo: string } }
interface Miembro { rol: string; perfiles: { id: string; nombre: string; usuario: string | null; avatar_url: string | null } | null }

export default async function Academia({ params }: PageProps<"/a/[academia]">) {
  const { academia: slug } = await params;
  const supabase = await crearClienteServidor();
  const a = await cargar(slug);
  if (!a) notFound();
  const estilo = normalizarEstilo(a.tema), secciones = seccionesVisibles(estilo, SECCIONES_ACADEMIA);
  const [{ data: cursos }, { data: vivos }, { data: equipo }, { data: fisico }, reserva, mentorias] = await Promise.all([
    supabase.from("cursos").select(SELECT_TARJETA).eq("academia_id", a.id).eq("estado", "publicado").order("publicado_en", { ascending: false }),
    supabase.from("sesiones_vivo").select("id, titulo, inicia_en, estado, cursos!inner(slug, titulo, estado)").eq("academia_id", a.id).eq("cursos.estado", "publicado")
      .or(`estado.eq.en_curso,and(estado.eq.programada,inicia_en.gte.${new Date().toISOString()})`).order("inicia_en").limit(4).returns<Vivo[]>(),
    supabase.from("academia_miembros").select("rol, perfiles(id, nombre, usuario, avatar_url)").eq("academia_id", a.id).order("creado_en").limit(12).returns<Miembro[]>(),
    // Consulta aparte: sin la migración 0021 la vitrina sigue abriendo.
    supabase.from("academias").select("local_fisico").eq("id", a.id).maybeSingle(),
    enlaceReserva(supabase, { academia_id: a.id }),
    ofertasMentoria(supabase, { academiaId: a.id }),
  ]);
  const rubros = ((a.academias_rubros ?? []) as unknown as { rubros: { nombre: string; imagen_url?: string | null } }[]).map((r) => r.rubros);
  const personas = (equipo ?? []).filter((m) => m.perfiles);
  const local = normalizarLocal(fisico?.local_fisico), instagram = vitrinaInstagram(a.redes);

  const contenido: Record<keyof typeof SECCIONES_ACADEMIA, ReactNode> = {
    cursos: cursos?.length ? <GrillaCursos cursos={cursos as unknown as CursoTarjeta[]} /> : <Vacio titulo="Esta academia todavía no publicó cursos" />,
    vivos: vivos?.length ? (
      <ul className="grid gap-3 sm:grid-cols-2">
        {vivos.map((v) => (
          <li key={v.id}>
            <Link href={`/a/${slug}/${v.cursos.slug}`} className="block h-full border border-borde bg-tarjeta p-4">
              <p className="text-sm font-semibold text-secundario">{v.estado === "en_curso" ? "En vivo ahora" : new Date(v.inicia_en).toLocaleString("es-UY", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Montevideo" })}</p>
              <p className="mt-1 font-semibold">{v.titulo}</p>
              <p className="text-sm text-suave">{v.cursos.titulo}</p>
            </Link>
          </li>
        ))}
      </ul>
    ) : null,
    equipo: personas.length ? (
      <ul className="flex flex-wrap gap-3">
        {personas.map(({ rol, perfiles: p }) => (
          <li key={p!.id}>
            <Link href={`/perfil/${p!.usuario || p!.id}`} className="flex items-center gap-3 border border-borde bg-tarjeta p-3 pr-5">
              <span className="grid h-12 w-12 flex-none place-items-center overflow-hidden rounded-full bg-borde font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p!.avatar_url ? <img src={conBase(p!.avatar_url)} alt="" className="h-full w-full object-cover" /> : (p!.nombre || "M").slice(0, 1)}
              </span>
              <span><span className="block font-semibold">{p!.nombre || "Miembro"}</span><span className="block text-sm text-suave">{rol === "propietario" ? "Dirección" : "Docente"}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    ) : null,
    contacto: local && <Local local={local} />,
  };

  return (
    <ProveedorTema tema={estilo}>
      <div className="mx-auto max-w-6xl px-4 pb-14 pt-4">
        <CabeceraPerfil
          estilo={estilo}
          nombre={a.nombre}
          detalle={[...rubros.map((r) => r.nombre), ...(a.verificada ? ["✓ Verificada"] : [])].join(" · ")}
          logo={a.logo_url}
          portada={a.portada_url || rubros.find((r) => r.imagen_url)?.imagen_url}
        />
        {a.descripcion && <p className="mt-5 max-w-3xl whitespace-pre-line px-3 leading-relaxed sm:px-6">{a.descripcion}</p>}
        <div className="px-3 sm:px-6"><BotonTurno href={reserva} /><Redes enlaces={enlacesRedes(a.redes)} mapa={secciones.includes("contacto") ? comoLlegar(local) : null} /></div>
        {secciones.map((s) => contenido[s] && (
          <section key={s} className="mt-10">
            <h2 className="mb-4 font-display text-xl font-semibold">{SECCIONES_ACADEMIA[s]}</h2>
            {contenido[s]}
          </section>
        ))}
        {mentorias.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 font-display text-xl font-semibold">Mentorías uno a uno</h2>
            <ul className="grid gap-3 sm:grid-cols-2">{mentorias.map((o) => <li key={o.id}><TarjetaMentoria oferta={o} /></li>)}</ul>
          </section>
        )}
        {instagram && (
          <section className="mt-10">
            <h2 className="mb-4 font-display text-xl font-semibold">Trabajos en Instagram</h2>
            <Instagram {...instagram} />
          </section>
        )}
        <p className="mt-10 px-3 sm:px-6"><Denunciar className="enlace-denunciar" texto="Denunciar esta academia" tipo="academia" id={a.id} /></p>
      </div>
    </ProveedorTema>
  );
}
