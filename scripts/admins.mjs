// Da rol admin a los emails de ADMIN_EMAILS (separados por coma). Corre en pre-deploy, vía API de Supabase (service role).
import { createClient } from "@supabase/supabase-js";
const emails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
if (!emails.length || !process.env.SUPABASE_SERVICE_ROLE_KEY) process.exit(0);
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
if (error) { console.warn(`[admins] ${error.message}`); process.exit(0); }
const ids = data.users.filter((u) => emails.includes((u.email ?? "").toLowerCase())).map((u) => u.id);
if (ids.length) {
  const r = await db.from("perfiles").update({ rol: "admin" }).in("id", ids);
  console.log(r.error ? `[admins] ${r.error.message}` : `[admins] ${ids.length} perfil(es) con rol admin`);
} else console.log("[admins] Ningún usuario registrado con esos emails todavía.");
