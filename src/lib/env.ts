import { z } from "zod";

const esquema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SITIO_URL: z.string().url().default("http://localhost:3000"),
  PROVEEDOR_PAGOS: z.enum(["demo", "mercadopago", "stripe"]).default("demo"),
  /** "1" mientras la pasarela real use credenciales de prueba: la página avisa que no se mueve dinero. */
  PAGOS_DE_PRUEBA: z.enum(["0", "1"]).default("0"),
  PROVEEDOR_VIDEO: z.enum(["demo", "mux"]).default("demo"),
  /** "demo": el video va directo del docente a cada alumno, sin proveedor. Ver docs/13-vivos.md. */
  PROVEEDOR_VIVO: z.enum(["demo", "daily"]).default("demo"),
  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  /** Aplicación con la que los vendedores conectan su cuenta. Sin las dos, la tienda no puede cobrar. */
  MERCADOPAGO_CLIENT_ID: z.string().optional(),
  MERCADOPAGO_CLIENT_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  MUX_TOKEN_ID: z.string().optional(),
  MUX_TOKEN_SECRET: z.string().optional(),
  MUX_SIGNING_KEY_ID: z.string().optional(),
  MUX_SIGNING_PRIVATE_KEY: z.string().optional(),
  MUX_WEBHOOK_SECRET: z.string().optional(),
  DAILY_API_KEY: z.string().optional(),
  DAILY_WEBHOOK_SECRET: z.string().optional(),
  DAILY_DOMINIO: z.string().optional(),
  /** Reparto de los vivos y servidores intermedios. Ver docs/13-vivos.md. */
  CLOUDFLARE_REALTIME_APP_ID: z.string().optional(),
  CLOUDFLARE_REALTIME_APP_SECRET: z.string().optional(),
  CLOUDFLARE_TURN_ID: z.string().optional(),
  CLOUDFLARE_TURN_SECRET: z.string().optional(),
  /** Solo cambia para probar contra el reparto simulado de scripts/vivo. */
  CLOUDFLARE_REALTIME_URL: z.string().url().default("https://rtc.live.cloudflare.com/v1"),
  DEMO_WEBHOOK_SECRET: z.string().default("demo-secreto-local"),
  PROVEEDOR_CORREO: z.enum(["demo", "resend"]).default("demo"),
  RESEND_API_KEY: z.string().optional(),
  CORREO_REMITENTE: z.string().default("PulsoLook <hola@pulsolook.com>"),
  CORREO_RESPUESTA: z.string().optional(),
  /** Con código de país y solo dígitos. Sin número, el botón de WhatsApp no aparece. */
  WHATSAPP_NUMERO: z.string().regex(/^\d{8,15}$/).optional().catch(undefined),
  FOUNDER_PASS: z.enum(["0", "1"]).default("1"),
  /** Código de la etiqueta HTML que da Search Console para probar que el sitio es nuestro. */
  GOOGLE_VERIFICACION: z.string().optional(),
  /** Página de Facebook e Instagram de PulsoLook, para publicar solo. Ver docs/08-contenido.md. */
  META_PAGINA_ID: z.string().optional(),
  META_PAGINA_TOKEN: z.string().optional(),
  INSTAGRAM_ID: z.string().optional(),
  /** Ayudante que ordena en clases lo que cuenta el docente. Se paga por uso. Ver docs/09-armador.md. */
  ANTHROPIC_API_KEY: z.string().optional(),
});

export const env = esquema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
  NEXT_PUBLIC_SITIO_URL: process.env.NEXT_PUBLIC_SITIO_URL || undefined,
  PROVEEDOR_PAGOS: process.env.PROVEEDOR_PAGOS || undefined,
  PAGOS_DE_PRUEBA: process.env.PAGOS_DE_PRUEBA || undefined,
  PROVEEDOR_VIDEO: process.env.PROVEEDOR_VIDEO || undefined,
  PROVEEDOR_VIVO: process.env.PROVEEDOR_VIVO || undefined,
  MERCADOPAGO_ACCESS_TOKEN: process.env.MERCADOPAGO_ACCESS_TOKEN,
  MERCADOPAGO_WEBHOOK_SECRET: process.env.MERCADOPAGO_WEBHOOK_SECRET,
  MERCADOPAGO_CLIENT_ID: process.env.MERCADOPAGO_CLIENT_ID || undefined,
  MERCADOPAGO_CLIENT_SECRET: process.env.MERCADOPAGO_CLIENT_SECRET || undefined,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  MUX_TOKEN_ID: process.env.MUX_TOKEN_ID,
  MUX_TOKEN_SECRET: process.env.MUX_TOKEN_SECRET,
  MUX_SIGNING_KEY_ID: process.env.MUX_SIGNING_KEY_ID,
  MUX_SIGNING_PRIVATE_KEY: process.env.MUX_SIGNING_PRIVATE_KEY,
  MUX_WEBHOOK_SECRET: process.env.MUX_WEBHOOK_SECRET,
  DAILY_API_KEY: process.env.DAILY_API_KEY,
  DAILY_WEBHOOK_SECRET: process.env.DAILY_WEBHOOK_SECRET,
  DAILY_DOMINIO: process.env.DAILY_DOMINIO,
  CLOUDFLARE_REALTIME_APP_ID: process.env.CLOUDFLARE_REALTIME_APP_ID?.trim() || undefined,
  CLOUDFLARE_REALTIME_APP_SECRET: process.env.CLOUDFLARE_REALTIME_APP_SECRET?.trim() || undefined,
  CLOUDFLARE_TURN_ID: process.env.CLOUDFLARE_TURN_ID?.trim() || undefined,
  CLOUDFLARE_TURN_SECRET: process.env.CLOUDFLARE_TURN_SECRET?.trim() || undefined,
  CLOUDFLARE_REALTIME_URL: process.env.CLOUDFLARE_REALTIME_URL || undefined,
  DEMO_WEBHOOK_SECRET: process.env.DEMO_WEBHOOK_SECRET || undefined,
  PROVEEDOR_CORREO: process.env.PROVEEDOR_CORREO || undefined,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  CORREO_REMITENTE: process.env.CORREO_REMITENTE || undefined,
  CORREO_RESPUESTA: process.env.CORREO_RESPUESTA || undefined,
  WHATSAPP_NUMERO: process.env.WHATSAPP_NUMERO?.replace(/[\s+()-]/g, "") || undefined,
  FOUNDER_PASS: process.env.FOUNDER_PASS || undefined,
  GOOGLE_VERIFICACION: process.env.GOOGLE_VERIFICACION || undefined,
  META_PAGINA_ID: process.env.META_PAGINA_ID || undefined,
  META_PAGINA_TOKEN: process.env.META_PAGINA_TOKEN || undefined,
  INSTAGRAM_ID: process.env.INSTAGRAM_ID || undefined,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || undefined,
});

export const supabaseConfigurado = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** Ninguna venta mueve dinero real: pasarela simulada o credenciales de prueba. */
export const cobrosDePrueba = env.PROVEEDOR_PAGOS === "demo" || env.PAGOS_DE_PRUEBA === "1";
