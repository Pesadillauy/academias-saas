import { env } from "@/lib/env";
import { vivoDaily } from "./daily";
import { vivoDemo } from "./demo";
export const adaptadorVivo = (proveedor: string = env.PROVEEDOR_VIVO) => (proveedor === "daily" ? vivoDaily : vivoDemo);
export type { AdaptadorVivo, EventoVivo } from "./tipos";
