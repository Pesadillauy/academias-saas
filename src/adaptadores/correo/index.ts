import { env } from "@/lib/env";
import { correoDemo } from "./demo";
import { correoResend } from "./resend";
export const adaptadorCorreo = () => (env.PROVEEDOR_CORREO === "resend" ? correoResend : correoDemo);
export type { AdaptadorCorreo, Correo } from "./tipos";
