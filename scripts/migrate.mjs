// Applies migrations/*.sql once each, then makes sure the superadmin exists.
// An existing superadmin is never touched, so re-running cannot reset a password.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { hashPassword } from "../lib/password.mjs";

// A database named on the command line wins over the live one in .env.local.
const given = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
for (const file of [".env.local", ".env"]) if (existsSync(file)) process.loadEnvFile(file);

const connectionString = given ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

console.log(`database: ${new URL(connectionString).hostname.split(".")[0]}`);
const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  for (const name of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await client.query("BEGIN");
    try {
      await client.query(readFileSync(`migrations/${name}`, "utf8"));
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
    console.log(`applied ${name}`);
  }

  const { rows } = await client.query("SELECT 1 FROM users LIMIT 1");
  if (rows.length === 0) {
    const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SUPERADMIN_DEFAULT_PASSWORD;
    if (!email || !password) throw new Error("Set SUPERADMIN_EMAIL and SUPERADMIN_DEFAULT_PASSWORD to create the first login");
    await client.query("INSERT INTO users (email, name, password_hash) VALUES ($1, 'Super Admin', $2)", [email, await hashPassword(password)]);
    console.log("superadmin created");
  }
  console.log("database is up to date");
} finally {
  await client.end();
}
