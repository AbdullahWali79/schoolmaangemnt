import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { one, rows } from "./db";

const COOKIE = "nss_session";
const DAYS = 7;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type User = { id: number; email: string; name: string; role: string; must_change_password: boolean };

export const currentUser = cache(async (): Promise<User | undefined> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return undefined;
  return one<User>(
    `SELECT u.id, u.email, u.name, u.role, u.must_change_password
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hash(token)],
  );
});

/** Every page and every server action starts with this. */
export async function requireAdmin(): Promise<User> {
  const user = await currentUser();
  if (!user || user.role !== "superadmin") redirect("/login");
  return user;
}

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  await rows("DELETE FROM sessions WHERE expires_at < now()");
  await rows("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [hash(token), userId, DAYS]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await rows("DELETE FROM sessions WHERE token_hash = $1", [hash(token)]);
  jar.delete(COOKIE);
}
