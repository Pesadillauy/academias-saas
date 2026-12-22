import { ingresar } from "@/acciones/auth";
import { FormAuth } from "@/componentes/comun/FormAuth";

export const metadata = { title: "Ingresar", robots: { index: false } };

export default async function Pagina({ searchParams }: PageProps<"/ingresar">) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  return <FormAuth modo="ingresar" accion={ingresar} error={s("error")} ok={s("ok")} siguiente={s("siguiente")} />;
}
