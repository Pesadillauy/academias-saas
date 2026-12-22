import { metadatosPublicos } from "@/lib/seo";
import { registrarse } from "@/acciones/auth";
import { FormAuth } from "@/componentes/comun/FormAuth";

export const metadata = metadatosPublicos({ titulo: "Crear cuenta gratis", descripcion: "Sumate a PulsoLook: mostrá tus trabajos, aprendé de quienes viven del oficio y seguí a colegas de tu rubro.", ruta: "/registro" });

export default async function Pagina({ searchParams }: PageProps<"/registro">) {
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  return <FormAuth modo="registro" accion={registrarse} error={s("error")} siguiente={s("siguiente")} />;
}
