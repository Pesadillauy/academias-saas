import Link from "@/componentes/ui/Enlace";
import { Encabezado, Vacio } from "@/componentes/ui/basicos";
import { nombreTema } from "@/dominio/cuidado";
import { haceCuanto } from "@/dominio/fecha";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Ayuda" };
type Fila = { id: string; tema: string; estado: string; correo: string | null; actualizado: string; perfiles: { nombre: string } | null };

export default async function AyudaAdmin({ searchParams }: PageProps<"/admin/ayuda">) {
  const todos = (await searchParams).ver === "todos";
  const db = await crearClienteServidor();
  let consulta = db.from("ayuda_pedidos").select("id, tema, estado, correo, actualizado, perfiles(nombre)");
  // Lo que espera respuesta, de lo más viejo a lo más nuevo.
  consulta = todos ? consulta.order("actualizado", { ascending: false }) : consulta.eq("estado", "abierto").order("actualizado");
  const { data } = await consulta.limit(100).returns<Fila[]>();
  const ahora = new Date().getTime();
  return (
    <div className="centro-ayuda">
      <Encabezado titulo="Ayuda y reclamos" subtitulo="Consultas, devoluciones y respuestas a lo que retiraste." accion={<Link className="boton-2" href={todos ? "/admin/ayuda" : "/admin/ayuda?ver=todos"}>{todos ? "Ver los que esperan" : "Ver todos"}</Link>} />
      {!data?.length ? <Vacio titulo={todos ? "Todavía no hay pedidos" : "No hay pedidos esperando respuesta"} /> : (
        <ul className="pedidos">{data.map((p) => (
          <li key={p.id}><Link href={"/admin/ayuda/" + p.id} data-nuevo={p.estado === "abierto" || undefined}>
            <span><strong>{nombreTema(p.tema)}</strong><small>{p.perfiles?.nombre || p.correo || "Miembro"} · {haceCuanto(p.actualizado, ahora)}</small></span>
            <em>{p.estado === "abierto" ? "Falta responder" : p.estado === "respondido" ? "Respondido" : "Cerrado"}</em>
          </Link></li>
        ))}</ul>
      )}
    </div>
  );
}
