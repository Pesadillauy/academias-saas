import { notFound } from "next/navigation";
import { ProveedorTema, type Tema } from "@/componentes/tema/ProveedorTema";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export const metadata = { title: "Certificado", robots: { index: false } };

export default async function Certificado({ params }: PageProps<"/certificados/[codigo]">) {
  const { codigo } = await params;
  const supabase = await crearClienteServidor();
  const { data: c } = await supabase
    .from("certificados")
    .select("codigo, emitido_en, perfiles(nombre), cursos(titulo), academias(nombre, tema, logo_url)")
    .eq("codigo", codigo.toUpperCase())
    .maybeSingle();
  if (!c) notFound();
  const p = c.perfiles as unknown as { nombre: string };
  const cu = c.cursos as unknown as { titulo: string };
  const a = c.academias as unknown as { nombre: string; tema: Tema };
  return (
    <ProveedorTema tema={a.tema}>
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border-8 border-primario bg-white p-12 text-center shadow-xl">
          <p className="text-sm uppercase tracking-[0.3em] text-suave">Certificado de finalización</p>
          <p className="mt-8 text-suave">Se certifica que</p>
          <p className="mt-2 font-display text-4xl font-semibold">{p.nombre}</p>
          <p className="mt-6 text-suave">completó y aprobó por mérito el curso</p>
          <p className="mt-2 text-2xl font-semibold">{cu.titulo}</p>
          <p className="mt-8 text-sm">{a.nombre} · {new Date(c.emitido_en).toLocaleDateString("es-UY", { dateStyle: "long", timeZone: "America/Montevideo" })}</p>
          <p className="mt-6 font-mono text-xs text-suave">Código de verificación: {c.codigo}</p>
        </div>
      </div>
    </ProveedorTema>
  );
}
