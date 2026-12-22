import { env } from "@/lib/env";
import { vivoDaily } from "./daily";
import type { AdaptadorVivo } from "./tipos";

/** Sin proveedor, los vivos y las mentorías van directo entre los dispositivos (docs/11-vivos.md). */
export const hayProveedorVivo = env.PROVEEDOR_VIVO === "daily";
export const adaptadorVivo = (): AdaptadorVivo => vivoDaily;
export type { AdaptadorVivo, EventoVivo } from "./tipos";
