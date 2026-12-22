import Link from "@/componentes/ui/Enlace";
import { claseInput } from "@/componentes/ui/basicos";
import type { Rubro } from "@/lib/tipos";
import { conBase } from "@/lib/rutas";

type SP = Record<string, string | undefined>;
const conParam = (sp: SP, k: string, v?: string) => {
  const p = new URLSearchParams(Object.entries({ ...sp, [k]: v }).filter(([, x]) => x) as [string, string][]);
  return `/explorar?${p}`;
};

export function Filtros({ rubros, sp }: { rubros: Rubro[]; sp: SP }) {
  return (
    <div className="space-y-4">
      <form action={conBase("/explorar")} className="flex gap-2">
        {sp.rubro && <input type="hidden" name="rubro" value={sp.rubro} />}
        <input name="q" defaultValue={sp.q} placeholder="Buscar: fade, balayage, kapping…" className={claseInput} />
        <button className="rounded-lg bg-primario px-4 text-sm font-medium text-white">Buscar</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <Chip href={conParam(sp, "rubro")} activo={!sp.rubro}>Todos</Chip>
        {rubros.map((r) => <Chip key={r.id} href={conParam(sp, "rubro", r.slug)} activo={sp.rubro === r.slug} color={r.color}>{r.nombre}</Chip>)}
      </div>
      <div className="flex flex-wrap gap-2 text-sm">
        {[["", "Cualquier nivel"], ["inicial", "Inicial"], ["intermedio", "Intermedio"], ["avanzado", "Avanzado"]].map(([v, t]) => (
          <Chip key={t} href={conParam(sp, "nivel", v || undefined)} activo={(sp.nivel ?? "") === v} chico>{t}</Chip>
        ))}
        <span className="mx-1 text-borde">|</span>
        {[["", "Toda modalidad"], ["online", "Online"], ["presencial", "Presencial"]].map(([v, t]) => (
          <Chip key={t} href={conParam(sp, "modalidad", v || undefined)} activo={(sp.modalidad ?? "") === v} chico>{t}</Chip>
        ))}
        <span className="mx-1 text-borde">|</span>
        {[["", "Todos los precios"], ["gratis", "Gratis"], ["suscripcion", "Incluidos en Pro"]].map(([v, t]) => (
          <Chip key={t} href={conParam(sp, "precio", v || undefined)} activo={(sp.precio ?? "") === v} chico>{t}</Chip>
        ))}
      </div>
    </div>
  );
}

function Chip({ href, activo, color, chico, children }: { href: string; activo: boolean; color?: string | null; chico?: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={`rounded-full border ${chico ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-sm"} transition ${activo ? "border-transparent text-white" : "border-borde bg-tarjeta hover:bg-stone-100"}`}
      style={activo ? { background: "var(--color-acento)", color: "#121512", boxShadow: color ? "inset 0 -3px "+color : undefined } : undefined}>
      {children}
    </Link>
  );
}
