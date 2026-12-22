import "server-only";
import { env } from "@/lib/env";
import { redactorClaude } from "./claude";
import type { AdaptadorRedactor } from "./tipos";

/** null = sin clave cargada. El armador funciona igual: el docente completa cada clase a mano. */
export const adaptadorRedactor = (): AdaptadorRedactor | null => (env.ANTHROPIC_API_KEY ? redactorClaude(env.ANTHROPIC_API_KEY) : null);
export type { AdaptadorRedactor, CursoRedactado } from "./tipos";
