/** Tintes suaves para portadas sin imagen. Se asignan por posición del rubro, no por nombre. */
export const TONOS = [
  { fondo: "#EEF0FF", trazo: "#4F46E5" },
  { fondo: "#F2FAD9", trazo: "#4D6410" },
  { fondo: "#E9EBEF", trazo: "#0B0D12" },
  { fondo: "#E8F0FE", trazo: "#3347C9" },
  { fondo: "#F1EEFB", trazo: "#5B45C9" },
  { fondo: "#EDF3EE", trazo: "#2F5B3C" },
] as const;
export const tono = (i: number) => TONOS[((i % TONOS.length) + TONOS.length) % TONOS.length];
