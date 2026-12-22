export interface Correo { para: string; asunto: string; html: string; texto: string; /** Evita envíos repetidos si se reintenta. */ clave: string }
export interface AdaptadorCorreo { readonly nombre: "demo" | "resend"; enviar(c: Correo): Promise<void> }
