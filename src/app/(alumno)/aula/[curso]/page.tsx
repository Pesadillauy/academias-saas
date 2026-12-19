import { redirect } from "next/navigation";
import { Vacio } from "@/componentes/ui/basicos";
import { cargarAula } from "@/lib/aula";

export default async function AulaInicio({ params }: PageProps<"/aula/[curso]">) {
  const { curso } = await params;
  const { modulos, estadoPorModulo } = await cargarAula(curso);
  const siguiente = modulos.find((m) => estadoPorModulo.get(m.id)?.estado === "disponible") ?? modulos.at(-1);
  if (siguiente) redirect(`/aula/${curso}/${siguiente.id}`);
  return <Vacio titulo="Este curso todavía no tiene módulos" />;
}
