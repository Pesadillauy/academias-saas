import { z } from "zod";

const esquema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SITIO_URL: z.string().url().default("http://localhost:3000"),
  PROVEEDOR_PAGOS: z.enum(["demo", "mercadopago", "stripe"]).default("demo"),
  PROVEEDOR_VIDEO: z.enum(["demo", "mux"]).default("demo"),
  PROVEEDOR_VIVO: z.enum(["demo", "daily"]).default("demo"),
  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  MUX_TOKEN_ID: z.string().optional(),
  MUX_TOKEN_SECRET: z.string().optional(),
  MUX_SIGNING_KEY_ID: z.string().optional(),
  MUX_SIGNING_PRIVATE_KEY: z.string().optional(),
  DAILY_API_KEY: z.string().optional(),
  DAILY_DOMINIO: z.string().optional(),
  DEMO_WEBHOOK_SECRET: z.string().default("demo-secreto-local"),
});

export const env = esquema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
  NEXT_PUBLIC_SITIO_URL: process.env.NEXT_PUBLIC_SITIO_URL || undefined,
  PROVEEDOR_PAGOS: process.env.PROVEEDOR_PAGOS || undefined,
  PROVEEDOR_VIDEO: process.env.PROVEEDOR_VIDEO || undefined,
  PROVEEDOR_VIVO: process.env.PROVEEDOR_VIVO || undefined,
  MERCADOPAGO_ACCESS_TOKEN: process.env.MERCADOPAGO_ACCESS_TOKEN,
  MERCADOPAGO_WEBHOOK_SECRET: process.env.MERCADOPAGO_WEBHOOK_SECRET,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  MUX_TOKEN_ID: process.env.MUX_TOKEN_ID,
  MUX_TOKEN_SECRET: process.env.MUX_TOKEN_SECRET,
  MUX_SIGNING_KEY_ID: process.env.MUX_SIGNING_KEY_ID,
  MUX_SIGNING_PRIVATE_KEY: process.env.MUX_SIGNING_PRIVATE_KEY,
  DAILY_API_KEY: process.env.DAILY_API_KEY,
  DAILY_DOMINIO: process.env.DAILY_DOMINIO,
  DEMO_WEBHOOK_SECRET: process.env.DEMO_WEBHOOK_SECRET || undefined,
});

export const supabaseConfigurado = Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
