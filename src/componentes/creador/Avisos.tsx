import { MensajeError } from "@/componentes/ui/basicos";

type SP = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Muestra ?error= y ?ok= que dejan las Server Actions al redirigir. */
export function Avisos({ sp }: { sp: SP }) {
  const error = uno(sp.error);
  const ok = uno(sp.ok);
  return (
    <div className="mb-4 space-y-2 empty:hidden">
      {error && <MensajeError mensaje={error} />}
      {ok && ok !== "1" && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p>}
      {ok === "1" && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Cambios guardados</p>}
    </div>
  );
}
