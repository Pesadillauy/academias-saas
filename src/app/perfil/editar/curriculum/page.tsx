import Link from "@/componentes/ui/Enlace";
import { redirect } from "next/navigation";
import { cambiarCompartir, decidirRecomendacion } from "@/acciones/curriculum";
import { BotonEnvio } from "@/componentes/creador/BotonEnvio";
import { CompartirEnlace } from "@/componentes/curriculum/CompartirEnlace";
import { FormularioCurriculum } from "@/componentes/curriculum/FormularioCurriculum";
import { MensajeError, Tarjeta } from "@/componentes/ui/basicos";
import { normalizarCurriculum } from "@/dominio/curriculum";
import { conBase } from "@/lib/rutas";
import { crearClienteServidor, usuarioActual } from "@/lib/supabase/servidor";
import { firmarFotos } from "@/lib/trabajos";

export const metadata = { title: "Tu currículum" };

export default async function EditarCurriculum({ searchParams }: PageProps<"/perfil/editar/curriculum">) {
  const db = await crearClienteServidor(), user = await usuarioActual();
  if (!user) redirect("/ingresar?siguiente=/perfil/editar/curriculum");
  const [{ data: cv, error: sinTabla }, { data: p }, { data: certificados }, { data: trabajos }, { data: recomendaciones }, sp] = await Promise.all([
    db.from("curriculos").select("codigo,compartido,datos,actualizado_en").maybeSingle(),
    db.from("perfiles").select("nombre,oficio").eq("id", user.id).single(),
    db.from("certificados").select("codigo,cursos(titulo),academias(nombre)").eq("perfil_id", user.id).order("emitido_en", { ascending: false }).returns<{ codigo: string; cursos: { titulo: string }; academias: { nombre: string } }[]>(),
    db.from("trabajos").select("id,autor,texto,fotos").eq("autor", user.id).order("creado", { ascending: false }).limit(24),
    db.from("recomendaciones").select("id,texto,visible,perfiles!recomendaciones_autor_fkey(nombre),academias(nombre)").eq("para", user.id).order("creado_en", { ascending: false }).returns<{ id: string; texto: string; visible: boolean; perfiles: { nombre: string }; academias: { nombre: string } }[]>(),
    searchParams,
  ]);
  const fotos = await firmarFotos(db, (trabajos ?? []).map((t) => ({ id: t.id, autor: t.autor, fotos: 1 })));
  return (
    <section className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/perfil">‹ Mi perfil</Link>
      <h1 className="mt-5 font-display text-2xl font-bold tracking-tight">Tu currículum</h1>
      <p className="mb-6 mt-1 text-sm text-suave">Tus certificados, trabajos y opiniones en un enlace o un PDF para buscar trabajo.</p>
      {typeof sp.error === "string" && <div className="mb-4"><MensajeError mensaje={sp.error} /></div>}
      {typeof sp.ok === "string" && <p role="status" className="mb-4 rounded-lg border border-borde bg-tarjeta px-4 py-3 text-sm">{sp.ok}</p>}
      {sinTabla ? <p>Esta parte todavía no está disponible. Volvé a intentarlo en unos minutos.</p> : (
        <div className="space-y-6">
          {cv && (
            <Tarjeta className="space-y-4 p-4 sm:p-6">
              <div>
                <h2 className="font-display text-lg font-semibold">{cv.compartido ? "Se puede ver con el enlace" : "Solo lo ves vos"}</h2>
                <p className="mt-1 text-sm text-suave">{cv.compartido ? "Lo abre cualquiera que lo reciba, aunque no tenga cuenta. No aparece en Google." : "Nadie más puede abrirlo hasta que actives compartir."}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <Link className="cv-boton" href={"/cv/" + cv.codigo}>Ver currículum</Link>
                <a className="cv-boton" href={conBase(`/cv/${cv.codigo}/pdf`)} download>Descargar PDF</a>
                {cv.compartido && <CompartirEnlace ruta={"/cv/" + cv.codigo} titulo={"Currículum de " + (p?.nombre ?? "")} />}
              </div>
              <form action={cambiarCompartir} className="flex flex-wrap gap-2.5">
                {cv.compartido ? <>
                  <BotonEnvio variante="secundario" className="min-h-11" name="op" value="dejar">Dejar de compartir</BotonEnvio>
                  <BotonEnvio variante="secundario" className="min-h-11" name="op" value="enlace">Cambiar el enlace</BotonEnvio>
                </> : <BotonEnvio className="min-h-11" name="op" value="compartir">Compartir</BotonEnvio>}
              </form>
              {cv.compartido && <p className="text-sm text-suave">Si cambiás el enlace, el anterior deja de abrir, también en los trabajos a los que ya te postulaste.</p>}
            </Tarjeta>
          )}
          <FormularioCurriculum key={cv?.actualizado_en ?? "nuevo"} datos={normalizarCurriculum(cv?.datos)} compartido={!!cv?.compartido} oficio={p?.oficio ?? ""}
            certificados={(certificados ?? []).map((c) => ({ codigo: c.codigo, titulo: c.cursos.titulo, academia: c.academias.nombre }))}
            trabajos={(trabajos ?? []).flatMap((t) => (fotos[t.id]?.[0] ? [{ id: t.id, texto: t.texto, foto: fotos[t.id][0] }] : []))} />
          <Tarjeta className="space-y-4 p-4 sm:p-6">
            <div>
              <h2 className="font-display text-lg font-semibold">Recomendaciones de tus docentes</h2>
              <p className="mt-1 text-sm text-suave">Compartí tu currículum y mandale el enlace a quien te enseñó. Al abrirlo con su cuenta va a poder escribirte una. Vos decidís si se muestra.</p>
            </div>
            {recomendaciones?.map((r) => (
              <div key={r.id} className="border-t border-borde pt-4">
                <p className="break-words">“{r.texto}”</p>
                <p className="mt-1 text-sm text-suave">{r.perfiles.nombre}, docente en {r.academias.nombre} · {r.visible ? "Se muestra" : "No se muestra"}</p>
                <form action={decidirRecomendacion} className="mt-3 flex flex-wrap gap-2.5">
                  <input type="hidden" name="id" value={r.id} />
                  <BotonEnvio variante={r.visible ? "secundario" : "primario"} className="min-h-11" name="op" value={r.visible ? "ocultar" : "mostrar"}>{r.visible ? "Ocultar" : "Mostrar"}</BotonEnvio>
                  <BotonEnvio variante="fantasma" className="min-h-11" name="op" value="borrar">Borrar</BotonEnvio>
                </form>
              </div>
            ))}
          </Tarjeta>
        </div>
      )}
    </section>
  );
}
