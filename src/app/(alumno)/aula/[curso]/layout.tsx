import Link from "next/link";
import { ListaModulos } from "@/componentes/aula/ListaModulos";
import { ProveedorTema } from "@/componentes/tema/ProveedorTema";
import { cargarAula } from "@/lib/aula";

export default async function LayoutAula({ children, params }: LayoutProps<"/aula/[curso]">) {
  const { curso: cursoId } = await params;
  const { curso, academia, modulos, estadoPorModulo } = await cargarAula(cursoId);
  return (
    <ProveedorTema tema={academia.tema}>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[300px_1fr]">
        <aside className="order-2 lg:order-none lg:sticky lg:top-20 lg:self-start">
          <Link href={`/a/${academia.slug}/${curso.slug}`} className="text-xs text-suave hover:underline">{academia.nombre}</Link>
          <h1 className="mb-4 font-display text-xl font-semibold leading-tight">{curso.titulo}</h1>
          <ListaModulos cursoId={cursoId} modulos={modulos} estados={estadoPorModulo} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </ProveedorTema>
  );
}
