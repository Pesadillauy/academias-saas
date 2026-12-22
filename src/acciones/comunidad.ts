"use server";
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
  revalidatePath("/");
  revalidatePath("/comunidad");
}
