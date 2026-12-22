import Link from "@/componentes/ui/Enlace";
import { cambiarAcademia } from "@/acciones/admin";
import { Avisos } from "@/componentes/creador/Avisos";
import { Boton, Encabezado, Etiqueta, Tarjeta } from "@/componentes/ui/basicos";
import { crearClienteServidor } from "@/lib/supabase/servidor";

interface Fila { id: string; slug: string; nombre: string; tipo: string; estado: string; verificada: boolean; creado_en: string; planes: { nombre: string }; perfiles: { nombre: string } }

function Btn({ id, campo, valor, texto, peligro }: { id: string; campo: string; valor: string; texto: string; peligro?: boolean }) {
  return <form action={cambiarAcademia}><input type="hidden" name="id" value={id} /><input type="hidden" name="campo" value={campo} /><input type="hidden" name="valor" value={valor} /><Boton variante={peligro ? "peligro" : "secundario"} className="px-3 py-1.5 text-xs">{texto}</Boton></form>;
}

export default async function AcademiasAdmin({ searchParams }: PageProps<"/admin/academias">) {
  const sp = await searchParams;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("academias").select("id, slug, nombre, tipo, estado, verificada, creado_en, planes(nombre), perfiles:propietario_id(nombre)").order("creado_en", { ascending: false });
  const academias = (data ?? []) as unknown as Fila[];
  return (
    <>
      <Encabezado titulo="Academias" subtitulo="Verificar permite publicar cursos sin pasar por revisión." />
      <Avisos sp={sp} />
      <div className="space-y-2">
        {academias.map((a) => (
          <Tarjeta key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-medium"><Link href={`/a/${a.slug}`} className="hover:underline">{a.nombre}</Link> {a.verificada && <Etiqueta color="verde">Verificada</Etiqueta>} {a.estado === "suspendida" && <Etiqueta color="rojo">Suspendida</Etiqueta>}</p>
              <p className="text-sm text-suave">{a.perfiles?.nombre} · plan {a.planes?.nombre} · {a.tipo}</p>
            </div>
            <div className="flex gap-2">
              {a.verificada ? <Btn id={a.id} campo="verificar" valor="0" texto="Quitar verificación" /> : <Btn id={a.id} campo="verificar" valor="1" texto="Verificar" />}
              {a.estado === "activa" ? <Btn id={a.id} campo="estado" valor="suspendida" texto="Suspender" peligro /> : <Btn id={a.id} campo="estado" valor="activa" texto="Reactivar" />}
            </div>
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
