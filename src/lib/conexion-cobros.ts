import "server-only";
import { env } from "@/lib/env";
import { BASE_PATH, urlSitio } from "@/lib/rutas";

/** Lo que hay que recordar entre que el vendedor sale a autorizar y vuelve. Diez minutos, solo para esa vuelta. */
export const COOKIE_CONEXION = "pulso_conexion";
export const opcionesConexion = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && env.NEXT_PUBLIC_SITIO_URL.startsWith("https"), path: `${BASE_PATH}/api/cobros`, maxAge: 600 } as const;
/** Tiene que ser idéntica a la cargada en la aplicación de Mercado Pago. */
export const urlRetorno = () => urlSitio("/api/cobros/retorno", env.NEXT_PUBLIC_SITIO_URL);
