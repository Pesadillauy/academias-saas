import { normalizarVendedor } from "@/dominio/vendedor";

/** Datos de quien vende, antes de comprar. Si todavía no los cargó no dibuja nada. */
export function QuienVende({ datos, academia }: { datos: unknown; academia: string }) {
  const v = normalizarVendedor(datos);
  if (!v) return null;
  return (
    <div className="border-t border-borde pt-3 text-sm">
      <p className="mb-1.5 font-medium">Vendido por {academia}</p>
      <dl className="space-y-1.5 pb-2 text-suave [overflow-wrap:anywhere]">
        <div><dt className="inline">Nombre o razón social: </dt><dd className="inline text-texto">{v.razon}</dd></div>
        <div><dt className="inline">RUT o documento: </dt><dd className="inline text-texto">{v.identificacion}</dd></div>
        <div><dt className="inline">Domicilio: </dt><dd className="inline text-texto">{v.domicilio}</dd></div>
        <div><dt className="inline">Correo: </dt><dd className="inline"><a className="text-texto underline underline-offset-4" href={`mailto:${v.correo}`}>{v.correo}</a></dd></div>
      </dl>
    </div>
  );
}
