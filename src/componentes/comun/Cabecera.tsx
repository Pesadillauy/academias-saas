import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Navegacion } from "./Navegacion";

export async function Cabecera() {
  const db = await crearClienteServidor();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return <Navegacion />;
  const [{ data: perfil }, { count }] = await Promise.all([
    db.from("perfiles").select("nombre,avatar_url,rol").eq("id", user.id).maybeSingle(),
    db.from("academia_miembros").select("academia_id", { count: "exact", head: true }).eq("perfil_id", user.id),
  ]);
  return <Navegacion cuenta={{ nombre: perfil?.nombre ?? "", foto: perfil?.avatar_url ?? null, admin: perfil?.rol === "admin", docente: !!count }} />;
}
