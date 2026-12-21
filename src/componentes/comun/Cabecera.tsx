import { crearClienteServidor } from "@/lib/supabase/servidor";
import { Navegacion } from "./Navegacion";

export async function Cabecera() {
  const db = await crearClienteServidor();
  const {data:{user}} = await db.auth.getUser();
  return <Navegacion sesion={!!user}/>;
}
