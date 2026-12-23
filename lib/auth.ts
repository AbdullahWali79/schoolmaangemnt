import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { can, canEdit, isSuper, type Access } from "./access";
import { one, rows } from "./db";

const COOKIE = "nss_session";
const DAYS = 7;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export type User = { id: number; email: string; name: string; role: string; access: string[]; must_change_password: boolean };

export const currentUser = cache(async (): Promise<User | undefined> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return undefined;
  return one<User>(
    `SELECT u.id, u.email, u.name, u.role, u.access, u.must_change_password
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`,
    [hash(token)],
  );
});

/** Every page and every server action starts with one of these four. This one is for things open to every login. */
export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

/** For viewing. Any one of the given accesses is enough. */
export async function requireAccess(...any: [Access, ...Access[]]): Promise<User> {
  const user = await requireUser();
  if (!can(user, ...any)) redirect("/no-access");
  return user;
}

/** For every change, and for pages that are only a form. */
export async function requireEdit(area: Access): Promise<User> {
  const user = await requireUser();
  if (!canEdit(user, area)) redirect("/no-access");
  return user;
}

export async function requireSuper(): Promise<User> {
  const user = await requireUser();
  if (!isSuper(user)) redirect("/no-access");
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
