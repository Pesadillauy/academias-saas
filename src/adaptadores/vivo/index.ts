import { env } from "@/lib/env";
import { vivoDaily } from "./daily";
import { vivoDemo } from "./demo";
export const adaptadorVivo = () => (env.PROVEEDOR_VIVO === "daily" ? vivoDaily : vivoDemo);
export type { AdaptadorVivo } from "./tipos";
