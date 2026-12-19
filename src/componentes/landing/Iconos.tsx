import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...p });

export const IconoTijera = (p: P) => (<svg {...base(p)}><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12" /></svg>);
export const IconoGota = (p: P) => (<svg {...base(p)}><path d="M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3Z" /><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" /></svg>);
export const IconoEsmalte = (p: P) => (<svg {...base(p)}><rect x="7" y="10" width="10" height="11" rx="2.5" /><path d="M9.5 10V7h5v3M10.5 7V3h3v4" /></svg>);
export const IconoBrillo = (p: P) => (<svg {...base(p)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></svg>);
export const IconoPeine = (p: P) => (<svg {...base(p)}><path d="M4 8h16v3H4zM6 11v8M9 11v8M12 11v8M15 11v8M18 11v8" /></svg>);
export const IconoPincel = (p: P) => (<svg {...base(p)}><path d="M14 4l6 6-7.5 7.5-6-6zM6.5 11.5 3 20l8.5-3.5" /></svg>);
export const IconoPlay = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="m10 8.5 5 3.5-5 3.5z" fill="currentColor" /></svg>);
export const IconoCamara = (p: P) => (<svg {...base(p)}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>);
export const IconoVideo = (p: P) => (<svg {...base(p)}><rect x="3" y="6" width="13" height="12" rx="2.5" /><path d="m16 10 5-3v10l-5-3" /></svg>);
export const IconoCheck = (p: P) => (<svg {...base(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconoFlecha = (p: P) => (<svg {...base(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
export const IconoMenu = (p: P) => (<svg {...base(p)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>);
export const IconoSello = (p: P) => (<svg {...base(p)}><circle cx="12" cy="9" r="6" /><path d="m9 14-1.5 7 4.5-2.5 4.5 2.5L15 14" /></svg>);
export const IconoGlobo = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" /></svg>);

/** Ícono por rubro: usa la columna `rubros.icono`; si falta, intenta por slug y cae a un pincel genérico. */
const PorNombre: Record<string, (p: P) => React.JSX.Element> = {
  tijera: IconoTijera, barberia: IconoTijera,
  gota: IconoGota, colorimetria: IconoGota,
  esmalte: IconoEsmalte, unas: IconoEsmalte,
  brillo: IconoBrillo, estetica: IconoBrillo,
  peine: IconoPeine, "peluqueria-femenina": IconoPeine, peluqueria: IconoPeine,
};
export function IconoRubro({ icono, slug, ...p }: P & { icono?: string | null; slug: string }) {
  const I = (icono && PorNombre[icono]) || PorNombre[slug] || IconoPincel;
  return <I {...p} />;
}
export const IconoCandado = (p: P) => (<svg {...base(p)}><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const IconoMic = (p: P) => (<svg {...base(p)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>);
export const IconoMano = (p: P) => (<svg {...base(p)}><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-8a1.5 1.5 0 0 1 3 0v8M14 11.5V5a1.5 1.5 0 0 1 3 0v9c0 4-2.5 7-6.5 7S5 18.5 4 16l-1.2-3a1.5 1.5 0 0 1 2.7-1.3L8 15" /></svg>);
export const IconoChat = (p: P) => (<svg {...base(p)}><path d="M4 5h16v11H9l-5 4z" /></svg>);
