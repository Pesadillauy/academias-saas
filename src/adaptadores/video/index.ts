import { env } from "@/lib/env";
import { videoDemo } from "./demo";
import { videoMux } from "./mux";
export const adaptadorVideo = () => (env.PROVEEDOR_VIDEO === "mux" ? videoMux : videoDemo);
export type { AdaptadorVideo, Reproduccion } from "./tipos";
