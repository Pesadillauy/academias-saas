import Link from "@/componentes/ui/Enlace";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variante = "primario" | "secundario" | "fantasma" | "peligro";
const estilos: Record<Variante, string> = {
  primario: "bg-primario text-sobre-primario hover:opacity-90",
  secundario: "border border-borde bg-tarjeta hover:bg-stone-100",
  fantasma: "hover:bg-stone-100",
  peligro: "bg-red-600 text-white hover:bg-red-700",
};

export function Boton({ variante = "primario", className, ...p }: ComponentProps<"button"> & { variante?: Variante }) {
  return <button {...p} className={cx("inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition disabled:opacity-50", estilos[variante], className)} />;
}

export function BotonLink({ variante = "primario", className, ...p }: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link {...p} className={cx("inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition", estilos[variante], className)} />;
}

export function Tarjeta({ className, ...p }: ComponentProps<"div">) {
  return <div {...p} className={cx("rounded-xl border border-borde bg-tarjeta", className)} />;
}

export function Etiqueta({ children, color = "stone" }: { children: ReactNode; color?: "stone" | "verde" | "ambar" | "rojo" | "azul" }) {
  const c = { stone: "bg-stone-100 text-stone-700", verde: "bg-emerald-100 text-emerald-800", ambar: "bg-amber-100 text-amber-800", rojo: "bg-red-100 text-red-800", azul: "bg-sky-100 text-sky-800" }[color];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", c)}>{children}</span>;
}

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{etiqueta}</span>
      {children}
      {ayuda && <span className="block text-xs text-suave">{ayuda}</span>}
    </label>
  );
}

export const claseInput = "w-full rounded-lg border border-borde bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primario/30";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={cx(claseInput, p.className)} />;
}
export function AreaTexto(p: ComponentProps<"textarea">) {
  return <textarea {...p} className={cx(claseInput, "min-h-24", p.className)} />;
}
export function Selector(p: ComponentProps<"select">) {
  return <select {...p} className={cx(claseInput, p.className)} />;
}

export function Vacio({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-borde p-10 text-center">
      <p className="font-medium">{titulo}</p>
      {texto && <p className="mt-1 text-sm text-suave">{texto}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function Encabezado({ titulo, subtitulo, accion }: { titulo: string; subtitulo?: string; accion?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-sm text-suave">{subtitulo}</p>}
      </div>
      {accion}
    </div>
  );
}

export function MensajeError({ mensaje }: { mensaje?: string | null }) {
  if (!mensaje) return null;
  return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{mensaje}</p>;
}

export { cx };
