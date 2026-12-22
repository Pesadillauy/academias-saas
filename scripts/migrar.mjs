// Aplica supabase/migrations/*.sql en orden, una sola vez cada una.
// Usa la misma tabla que la CLI / integración GitHub de Supabase (supabase_migrations.schema_migrations),
// así no se pisan si ambas corren. Uso: DATABASE_URL=... node scripts/migrar.mjs
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("[migrar] Sin DATABASE_URL: no se aplican migraciones.");
  process.exit(0);
}
const cliente = new pg.Client({ connectionString: url, ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : { rejectUnauthorized: false } });
try {
  await cliente.connect();
} catch (e) {
  // No frena el deploy: las tablas también pueden llegar por la integración GitHub de Supabase.
  console.warn(`[migrar] No se pudo conectar a la base (${e.message}). Revisá DATABASE_URL. Sigo sin migrar.`);
  process.exit(0);
}
await cliente.query(`create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`);
const { rows } = await cliente.query("select version from supabase_migrations.schema_migrations");
const hechas = new Set(rows.map((r) => r.version));
const dir = path.join(process.cwd(), "supabase/migrations");
for (const archivo of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  const [version, ...resto] = archivo.replace(/\.sql$/, "").split("_");
  if (hechas.has(version)) continue;
  console.log(`[migrar] Aplicando ${archivo}…`);
  const sql = fs.readFileSync(path.join(dir, archivo), "utf8").replace(/^\uFEFF/, "");
  try {
    await cliente.query("begin");
    await cliente.query(sql);
    await cliente.query("insert into supabase_migrations.schema_migrations (version, name) values ($1, $2)", [version, resto.join("_")]);
    await cliente.query("commit");
  } catch (e) {
    await cliente.query("rollback");
    console.error(`[migrar] Falló ${archivo}: ${e.message}`);
    process.exit(1);
  }
}
await cliente.end();
console.log("[migrar] Base al día.");
