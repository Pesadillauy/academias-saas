"use client";
import { createContext, useContext, useState, type ReactNode } from "react";

/** País/moneda elegida en el footer. Hoy hay precio local en UYU; el resto ve USD. */
export const PAISES = [
  { codigo: "UY", nombre: "Uruguay", moneda: "UYU" },
  { codigo: "AR", nombre: "Argentina", moneda: "USD" },
  { codigo: "MX", nombre: "México", moneda: "USD" },
  { codigo: "CL", nombre: "Chile", moneda: "USD" },
  { codigo: "CO", nombre: "Colombia", moneda: "USD" },
  { codigo: "PE", nombre: "Perú", moneda: "USD" },
  { codigo: "INT", nombre: "Otro país", moneda: "USD" },
] as const;
export type Pais = (typeof PAISES)[number];

const Ctx = createContext<{ pais: Pais; setPais: (codigo: string) => void } | null>(null);

export function ProveedorMoneda({ children }: { children: ReactNode }) {
  const [pais, set] = useState<Pais>(PAISES[0]);
  const setPais = (codigo: string) => set(PAISES.find((p) => p.codigo === codigo) ?? PAISES[0]);
  return <Ctx.Provider value={{ pais, setPais }}>{children}</Ctx.Provider>;
}

export function useMoneda() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useMoneda fuera de ProveedorMoneda");
  return c;
}

/** Montos en centavos por moneda, como en planes_precios. */
export function precioMensual(montos: Record<string, number>, moneda: string) {
  const m = montos[moneda] !== undefined ? moneda : "USD";
  const valor = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 0 }).format(montos[m] / 100);
  return { moneda: m, valor };
}

export function SelectorPais({ id, className }: { id: string; className?: string }) {
  const { pais, setPais } = useMoneda();
  return (
    <select id={id} value={pais.codigo} onChange={(e) => setPais(e.target.value)} className={className}>
      {PAISES.map((p) => (
        <option key={p.codigo} value={p.codigo}>{p.nombre} · {p.moneda}</option>
      ))}
    </select>
  );
}
