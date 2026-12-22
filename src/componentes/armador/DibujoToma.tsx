import type { Toma } from "@/dominio/armador";

/** Esquema de dónde va el celular en cada toma. El celular va en color y lo filmado en gris. */
const TRAZOS: Record<Toma["plano"], { celu: string; escena: string }> = {
  cara: { celu: "M18 34h12v30H18z M24 64v26 M14 90h20", escena: "M118 40a13 13 0 1 1-26 0 13 13 0 0 1 26 0 M78 92c0-20 10-30 27-30s27 10 27 30" },
  mesa: { celu: "M58 14h34v13H58z M92 20h30v70 M110 90h24", escena: "M22 74h82 M32 74v16 M94 74v16 M38 74v-9h14v9 M60 74V58h7v16 M76 74l12-11" },
  manos: { celu: "M16 40h12v28H16z M22 68v22 M12 90h20", escena: "M136 38 104 50c-9 3-15 8-20 15l5 4 15-10 M136 84l-30-6-20 4-8-6 M66 52v34 M60 52h12 M60 86h12" },
  resultado: { celu: "M69 74h12v18H69z M12 42h10v18H12z M128 42h10v18h-10z", escena: "M91 38a16 16 0 1 1-32 0 16 16 0 0 1 32 0 M34 51h12 M116 51h-12 M75 68v-6" },
};
export function DibujoToma({ plano }: { plano: Toma["plano"] }) {
  const t = TRAZOS[plano];
  return (
    <svg viewBox="0 0 150 104" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={t.escena} stroke="var(--suave)" />
      <path d={t.celu} stroke="var(--electrico)" />
    </svg>
  );
}
