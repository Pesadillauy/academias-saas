import { conBase } from "@/lib/rutas";
import Link from "@/componentes/ui/Enlace";
import { contextoConAcademia, primerValor } from "@/componentes/creador/contexto";
import { Avisos } from "@/componentes/creador/Avisos";
import { BotonLink, Encabezado, Etiqueta, Tarjeta, Vacio } from "@/componentes/ui/basicos";
import { formatearMonto } from "@/dominio/dinero";

const ESTADOS = {
  borrador: { texto: "Borrador", color: "stone" },
  en_revision: { texto: "En revisión", color: "azul" },
  publicado: { texto: "Publicado", color: "verde" },
  archivado: { texto: "Archivado", color: "rojo" },
} as const;

interface FilaCurso {
  id: string; titulo: string; estado: keyof typeof ESTADOS; modelo_acceso: string; precio_centavos: number; moneda: string;
  portada_url: string | null; rubros: { nombre: string; imagen_url?: string | null } | null; modulos: { count: number }[]; inscripciones: { count: number }[];
}

export default async function CursosPanel({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, academia } = await contextoConAcademia(primerValor(sp.academia));
  const { data } = await supabase
    .from("cursos")
    .select("id, titulo, estado, modelo_acceso, precio_centavos, moneda, portada_url, rubros(*), modulos(count), inscripciones(count)")
    .eq("academia_id", academia.id)
    .order("creado_en", { ascending: false });
  const cursos = (data ?? []) as unknown as FilaCurso[];

  return (
    <>
      <Encabezado titulo="Cursos" subtitulo={academia.nombre} accion={<BotonLink href={`/panel/cursos/armar?academia=${academia.id}`}>Armar un curso</BotonLink>} />
      <Avisos sp={sp} />
      {cursos.length === 0 ? (
        <Vacio titulo="Todavía no creaste cursos" texto="Contá cómo das tu clase y te armamos los textos, el guion para grabar, las preguntas y las láminas." accion={<div className="flex flex-wrap justify-center gap-2"><BotonLink href={`/panel/cursos/armar?academia=${academia.id}`}>Armar mi primer curso</BotonLink><BotonLink variante="secundario" href="/guia-docente">Ver la guía</BotonLink></div>} />
      ) : (
        <div className="space-y-3">
          {cursos.map((c) => (
            <div key={c.id}>
            <Link href={`/panel/cursos/${c.id}`}>
              <Tarjeta className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-stone-400">
                <div className="flex min-w-0 items-center gap-4">
                  {(c.portada_url || c.rubros?.imagen_url) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={conBase((c.portada_url || c.rubros?.imagen_url)!)} alt="" className="h-14 w-24 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0">
                  <p className="font-medium">{c.titulo}</p>
                  <p className="text-sm text-suave">
                    {c.rubros?.nombre} · {c.modulos[0]?.count ?? 0} módulos · {c.inscripciones[0]?.count ?? 0} alumnos ·{" "}
                    {c.modelo_acceso === "gratis" ? "Gratis" : c.modelo_acceso === "suscripcion" ? "Suscripción" : formatearMonto({ centavos: c.precio_centavos, moneda: c.moneda })}
                  </p>
                  </div>
                </div>
                <Etiqueta color={ESTADOS[c.estado].color}>{ESTADOS[c.estado].texto}</Etiqueta>
              </Tarjeta>
            </Link>
            <Link href={`/panel/cursos/${c.id}/material`} className="ml-4 inline-flex min-h-11 items-center text-sm underline">Guion y láminas</Link>
            {c.estado === "publicado" && <Link href={`/panel/publicidad?academia=${academia.id}&curso=${c.id}`} className="ml-4 inline-flex min-h-11 items-center text-sm underline">Promocionar este curso</Link>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
