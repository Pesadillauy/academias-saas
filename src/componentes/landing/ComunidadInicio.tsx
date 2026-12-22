import Link from "@/componentes/ui/Enlace";
import Image from "next/image";
import { conBase } from "@/lib/rutas";
import { crearClienteServidor } from "@/lib/supabase/servidor";

async function trabajosRecientes() {
  const db = await crearClienteServidor();
  const { data } = await db.from("trabajos").select("id,autor,texto").order("creado", { ascending: false }).limit(3);
  if (!data?.length) return [];
  const rutas = data.map(t => t.autor + "/" + t.id + ".webp");
  const { data: fotos } = await db.storage.from("trabajos").createSignedUrls(rutas, 3600);
  return data.flatMap((t,i) => {
    const src = fotos?.[i]?.signedUrl;
    return src ? [{src, alt:t.texto}] : [];
  });
}

export async function ComunidadInicio({ sesion }: { sesion: boolean }) {
  const trabajos = sesion ? await trabajosRecientes() : [];
  const fotos = trabajos.length ? trabajos : [
    {src:conBase("/demo/fade.jpg"), alt:"Barbería"},
    {src:conBase("/demo/unas.jpg"), alt:"Manicura"},
    {src:conBase("/demo/balayage.jpg"), alt:"Colorimetría"},
  ];
  return (
    <section aria-labelledby="titulo-comunidad" className="mx-auto max-w-6xl px-4 py-6">
      <div className="grid items-center gap-7 rounded-3xl bg-tinta p-6 text-white sm:p-9 md:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-lima">Comunidad</p>
          <h2 id="titulo-comunidad" className="mt-2 font-display text-3xl font-bold tracking-tight">Mostrá lo que aprendiste</h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/80">Subí una foto de tu trabajo, pedí consejos sobre una técnica y compartí ideas con gente de otras academias.</p>
          <Link href="/comunidad" className="mt-5 inline-flex rounded-xl bg-lima px-5 py-3 text-sm font-bold text-tinta hover:bg-white">{sesion ? "Abrir el muro" : "Ingresar a la comunidad"} →</Link>
        </div>
        <div>
          {trabajos.length > 0 && <p className="mb-3 text-sm font-semibold">Últimos trabajos</p>}
          <div className="grid auto-cols-fr grid-flow-col gap-2">
            {fotos.map(f => <div key={f.src} className="relative h-32 overflow-hidden rounded-2xl sm:h-48">
              <Image src={f.src} alt={f.alt} fill unoptimized className="object-cover" />
            </div>)}
          </div>
        </div>
      </div>
    </section>
  );
}