import { registrarse } from "@/acciones/auth";
import { FormAuth } from "@/componentes/comun/FormAuth";

export const metadata = { title: "Crear cuenta" };

export default async function Pagina({ searchParams }: PageProps<"/registro">) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  return <FormAuth modo="registro" accion={registrarse} error={s("error")} siguiente={s("siguiente")} />;
}
