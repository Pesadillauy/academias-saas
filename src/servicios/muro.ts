import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DatosTrabajo } from "@/componentes/trabajo/TarjetaTrabajo";
import { haceCuanto } from "@/dominio/fecha";
import { guiaReceta } from "@/dominio/receta";
import { listarRubros } from "@/lib/catalogo";
import { misGustos } from "@/lib/gustos";
import { recetasDe } from "@/servicios/recetas";
import { firmarFotos, SELECT_TRABAJO, type Trabajo } from "@/lib/trabajos";

export interface FiltroMuro { tag?: string; rubro?: string; siguiendo?: boolean; perfil?: string; guardados?: boolean; trabajo?: string; /** Solo los que tienen receta. */ recetas?: boolean }
export interface PaginaMuro { trabajos: DatosTrabajo[]; hayMas: boolean; error: boolean }

interface EnDesafio { trabajo: string; puesto: number | null; votos: number | null; desafios: { id: string; titulo: string; estado: string } | null }
/** Mientras dura se muestra que participa; después, solo si ganó. */
function enDesafio(p?: EnDesafio): DatosTrabajo["desafio"] {
  const gano = p?.puesto === 1 && !!p.votos;
  return p?.desafios && (gano || p.desafios.estado === "programado") ? { id: p.desafios.id, titulo: p.desafios.titulo, gano } : null;
}

const POR_PAGINA = 10;
const NADIE = ["00000000-0000-0000-0000-000000000000"];

/** Una página del muro lista para dibujar. La base decide qué puede ver cada persona. */
export async function paginaMuro(db: SupabaseClient, yo: string, f: FiltroMuro, pagina: number): Promise<PaginaMuro> {
  const [rubros, { data: guardadosDB }, { data: seguidosDB }, gustos] = await Promise.all([
    listarRubros(),
    db.from("red_guardados").select("trabajo").eq("actor", yo),
    db.from("red_seguidores").select("destino").eq("actor", yo),
    misGustos(),
  ]);
  const guardados = (guardadosDB ?? []).map((r) => r.trabajo as string);
  const sigo = new Set((seguidosDB ?? []).map((r) => r.destino as string));
  const rubro = rubros.find((r) => r.slug === f.rubro);
  // "Para vos": el orden lo decide la base según los gustos. Sin gustos o con un filtro, lo más nuevo primero.
  const paraVos = !f.perfil && !f.trabajo && !f.guardados && !f.recetas && !f.tag && !rubro && !f.siguiendo && gustos.length > 0
    ? (await db.rpc("trabajos_para_mi", { p_desde: (pagina - 1) * POR_PAGINA, p_limite: POR_PAGINA + 1 })).data as { id: string }[] | null : null;

  let consulta = db.from("trabajos").select(SELECT_TRABAJO).order("creado", { referencedTable: "respuestas" });
  if (paraVos) consulta = consulta.in("id", paraVos.map((t) => t.id));
  else {
    if (f.trabajo) consulta = consulta.eq("id", f.trabajo);
    if (f.guardados) consulta = consulta.in("id", guardados.length ? guardados : NADIE);
    else if (f.perfil) consulta = consulta.eq("autor", f.perfil);
    if (f.recetas) consulta = consulta.not("receta", "is", null);
    if (f.tag) consulta = consulta.ilike("texto", `%#${f.tag}%`);
    if (rubro) consulta = consulta.eq("rubro_id", rubro.id);
    if (f.siguiendo) consulta = consulta.in("autor", sigo.size ? [...sigo] : NADIE);
    consulta = consulta.order("creado", { ascending: false }).range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  }
  const { data, error } = await consulta.returns<Trabajo[]>();
  if (error) return { trabajos: [], hayMas: false, error: true };
  const ordenados = paraVos ? paraVos.flatMap((p) => data.find((t) => t.id === p.id) ?? []) : data;
  const lista = ordenados.slice(0, POR_PAGINA);

  // Rubros con cursos publicados: desde cada trabajo se llega a aprender esa técnica.
  const [fotos, recetas, { data: cursos }, { data: desafios }] = await Promise.all([
    firmarFotos(db, lista),
    recetasDe(db, lista.map((t) => t.id)),
    db.from("cursos").select("rubro_id").eq("estado", "publicado").in("rubro_id", lista.flatMap((t) => t.rubro_id ?? [])),
    db.from("desafio_participaciones").select("trabajo,puesto,votos,desafios!desafio_participaciones_desafio_fkey(id,titulo,estado)").in("trabajo", lista.map((t) => t.id)).eq("descalificada", false).returns<EnDesafio[]>(),
  ]);
  const conCursos = new Set((cursos ?? []).map((c) => c.rubro_id));
  const ahora = Date.now();
  return {
    error: false,
    hayMas: (paraVos ?? data).length > POR_PAGINA,
    trabajos: lista.map((t): DatosTrabajo => {
      const suRubro = rubros.find((r) => r.id === t.rubro_id);
      const otros = t.aplausos.filter((a) => a.autor !== yo);
      return {
        id: t.id, autor: t.autor, nombre: t.perfiles.nombre || "Miembro", avatar: t.perfiles.avatar_url, texto: t.texto, estado: t.estado,
        hace: haceCuanto(t.creado, ahora), editado: !!t.editado, fijado: !!t.fijado, fotos: fotos[t.id], musica: t.musica, lugar: t.lugar,
        rubro: suRubro ? { slug: suRubro.slug, nombre: suRubro.nombre, corto: suRubro.nombre_corto || suRubro.nombre, cursos: conCursos.has(suRubro.id) } : null,
        desafio: enDesafio(desafios?.find((p) => p.trabajo === t.id)),
        gustos: otros.length, meGusta: otros.length < t.aplausos.length, conocido: (otros.find((a) => sigo.has(a.autor)) ?? otros[0])?.perfiles?.nombre || null,
        guardado: guardados.includes(t.id), sigo: sigo.has(t.autor),
        receta: recetas[t.id]?.receta ?? null, origen: recetas[t.id]?.origen ?? null, repetida: recetas[t.id]?.repetida ?? 0, guia: t.autor === yo ? guiaReceta(suRubro?.receta) : null,
        comentarios: t.respuestas.map((r) => ({ id: r.id, autor: r.autor, nombre: r.perfiles.nombre || "Miembro", usuario: r.perfiles.usuario ?? null, avatar: r.perfiles.avatar_url, texto: r.texto, padre: r.padre, hace: haceCuanto(r.creado, ahora) })),
      };
    }),
  };
}
