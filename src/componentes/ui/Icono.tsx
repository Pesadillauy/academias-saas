const TRAZOS = {
  foto: "M4 7h3l2-3h6l2 3h3v13H4z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  galeria: "M4 4h16v16H4z M4 16l5-5 5 5 2-2 4 4 M16 8.5h.01",
  girar: "M20 11a8 8 0 0 0-14-4L4 9 M4 4v5h5 M4 13a8 8 0 0 0 14 4l2-2 M20 20v-5h-5",
  video: "M3 6h12v12H3z M15 10l6-3v10l-6-3",
  historia: "M12 8v8m-4-4h8 M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18",
  musica: "M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  lugar: "M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12 M14.5 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
  enlace: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1 M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  corazon: "M12 20S3.5 15 3.5 9A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 20.5 9C20.5 15 12 20 12 20z",
  comentario: "M4 4h16v12H10l-5 4v-4H4z",
  guardar: "M6 3h12v18l-6-5-6 5z",
  mas: "M12 5v14M5 12h14",
  cerrar: "M6 6l12 12M18 6L6 18",
  play: "M8 5l11 7-11 7z",
  pausa: "M8 5v14M16 5v14",
  opciones: "M5 12h.01M12 12h.01M19 12h.01",
  listo: "M5 12.5l4.5 4.5L19 7.5",
  flecha: "M9 5l7 7-7 7",
  atras: "M15 5l-7 7 7 7",
  enviar: "M21 3 10.5 13.5 M21 3l-6.5 18-4-7.5L3 9.5z",
  fijar: "M9 3h6l-1 7 4 4H6l4-4z M12 14v7",
  campana: "M18 9a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9 M10 20.5h4",
  varias: "M8 8h12v12H8z M4 16V4h12",
  instagram: "M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 7h.01",
  facebook: "M17 3.5h-2.5A4 4 0 0 0 10.5 7.5V21 M7 12h8.5",
  tiktok: "M13 3v12.5a4 4 0 1 1-4-4 M13 3c.3 3 2.5 5 6 5.2",
  whatsapp: "M4 20l1.3-4.2A8.5 8.5 0 1 1 8.5 19z M9 8.5c0 3.5 3 6.5 6.5 6.5l.5-2-2-1-1 1a5 5 0 0 1-2-2l1-1-1-2z",
  sitio: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18 M3 12h18 M12 3c5 5 5 13 0 18 M12 3c-5 5-5 13 0 18",
  bolsa: "M5 8h14l1 13H4z M8.5 11V7a3.5 3.5 0 0 1 7 0v4",
  trofeo: "M7 4h10v6a5 5 0 0 1-10 0z M7 6H4c0 3 1 5 3.3 5.2 M17 6h3c0 3-1 5-3.3 5.2 M12 15v5 M8 20h8",
  agenda: "M4 5.5h16v15H4z M4 10h16 M8 3v4 M16 3v4 M9 15l2 2 4-4",
  receta: "M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h3",
  reloj: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18 M12 7v5l3.5 2",
} as const;
export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ n, t = 20, lleno = false }: { n: NombreIcono; t?: number; lleno?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={t} height={t} fill={lleno ? "currentColor" : "none"} stroke="currentColor" strokeWidth={n === "opciones" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={TRAZOS[n]} />
    </svg>
  );
}
