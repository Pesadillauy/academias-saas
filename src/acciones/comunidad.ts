"use server";
import sharp from "sharp";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export async function participar(form: FormData) {
  const db = await crearClienteServidor();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/ingresar?siguiente=/comunidad");
  const autor = user.id;
  const op = form.get("accion");
  const texto = String(form.get("texto") ?? "").trim();
  const id = String(form.get("id") ?? "");
  const fotos = db.storage.from("trabajos");
  const fallo = () => redirect("/comunidad?error=guardar");

  if (op === "publicar") {
    const foto = form.get("foto");
    if (
      !(foto instanceof File) ||
      !foto.size ||
      foto.size > 5242880 ||
      !texto ||
      texto.length > 800
    )
      redirect("/comunidad?error=foto");
    const imagen = sharp(Buffer.from(await foto.arrayBuffer()), {
      limitInputPixels: 40000000,
    });
    const meta = await imagen.metadata().catch(() => null);
    if (!meta || !["jpeg", "png", "webp"].includes(meta.format))
      redirect("/comunidad?error=foto");
    const bytes = await imagen
      .rotate()
      .resize(1440, 1440, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer()
      .catch(() => null);
    if (!bytes) redirect("/comunidad?error=foto");
    const clave = crypto.randomUUID();
    const ruta = autor + "/" + clave + ".webp";
    if ((await fotos.upload(ruta, bytes, { contentType: "image/webp" })).error)
      return fallo();
    const slug = String(form.get("rubro") ?? "");
    const rubro = slug ? (await db.from("rubros").select("id").eq("slug", slug).maybeSingle()).data : null;
    if ((await db.from("trabajos").insert({ id: clave, texto, autor, ...(rubro ? { rubro_id: rubro.id } : {}) })).error) {
      await fotos.remove([ruta]);
      return fallo();
    }
  } else {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return fallo();
    const par = { trabajo: id, autor };
    if (op === "comentar") {
      if (
        !texto ||
        texto.length > 400 ||
        (await db.from("respuestas").insert({ ...par, texto })).error
      )
        return fallo();
    } else if (op === "like") {
      const { error } = await db.from("aplausos").insert(par);
      if (error && error.code !== "23505") return fallo();
    } else if (op === "quitar") {
      if ((await db.from("aplausos").delete().match(par)).error) return fallo();
    } else if (op === "borrar" || op === "borrarComentario") {
      const tabla = op === "borrar" ? "trabajos" : "respuestas";
      if (
        (
          await db
            .from(tabla)
            .delete()
            .match({ id, autor })
            .select("id")
            .single()
        ).error
      )
        return fallo();
      if (
        op === "borrar" &&
        (await fotos.remove([autor + "/" + id + ".webp"])).error
      )
        redirect("/comunidad?error=archivo");
    } else return fallo();
  }
  revalidatePath("/");
  revalidatePath("/comunidad");
  if (op === "publicar" && form.get("inicio") !== "1") redirect("/comunidad");
}
