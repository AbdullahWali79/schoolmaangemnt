import "server-only";
import { Client, neon, types } from "@neondatabase/serverless";

types.setTypeParser(1082, (v) => v); // date stays "YYYY-MM-DD"
types.setTypeParser(20, Number); // bigint counts and sums

// Cloudflare Workers cannot share a connection between requests, so there is no pool:
// single queries go over HTTP and each transaction opens its own short connection.
function url() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return process.env.DATABASE_URL;
}

export type Db = { query: (sql: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount: number | null }> };

export async function rows<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await neon(url()).query(sql, params as any[])) as T[];
}

export async function one<T = any>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await rows<T>(sql, params))[0];
}

export async function transaction<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const client = new Client(url());
  await client.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } finally {
    await client.end(); // closing without COMMIT rolls everything back
  }
}

/** Name of the unique constraint an error broke, if that is what it was. */
export function brokenUnique(error: unknown): string | undefined {
  const e = error as { code?: string; constraint?: string };
  return e?.code === "23505" ? (e.constraint ?? "unknown") : undefined;
}

/** True when a row is still used by another table, or points at one that does not exist. */
export const brokenLink = (error: unknown) => ["23503", "23001"].includes((error as { code?: string })?.code ?? "");
