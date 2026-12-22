import { env } from "@/lib/env";
import { videoDemo } from "./demo";
import { videoMux } from "./mux";
/** Sin argumento, el proveedor configurado. Para reproducir, pasá el proveedor con el que se guardó el video. */
export const adaptadorVideo = (proveedor: string = env.PROVEEDOR_VIDEO) => (proveedor === "mux" ? videoMux : videoDemo);
export type { AdaptadorVideo, EventoVideo, Reproduccion } from "./tipos";
