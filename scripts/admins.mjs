// Da rol admin a los emails de ADMIN_EMAILS (separados por coma). Corre en pre-deploy.
import pg from "pg";
const url = process.env.DATABASE_URL;
const emails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
if (!url || !emails.length) process.exit(0);
const c = new pg.Client({ connectionString: url, ssl: url.includes("127.0.0.1") || url.includes("localhost") ? false : { rejectUnauthorized: false } });
await c.connect();
const r = await c.query("update public.perfiles p set rol = 'admin' from auth.users u where u.id = p.id and lower(u.email) = any($1) and p.rol <> 'admin'", [emails]);
console.log(`[admins] ${r.rowCount} perfil(es) promovidos`);
await c.end();
