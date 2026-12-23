"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/app/actions";
import { ACCESS_KEYS } from "@/lib/access";
import { requireSuper } from "@/lib/auth";
import { brokenUnique, rows, transaction } from "@/lib/db";
import { hashPassword } from "@/lib/password.mjs";
import * as s from "@/lib/schemas";

const refresh = () => revalidatePath("/", "layout");
const person = z.object({
  name: s.text("Name"),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Enter a correct email")),
  access: z.array(z.enum(ACCESS_KEYS.flatMap((k) => [k, `${k}:view` as const]))).min(1, "Choose at least one access"),
});
const password = z.string().min(8, "Password must have at least 8 characters").max(200, "Password is too long");
const read = (form: FormData) => person.safeParse({ name: form.get("name"), email: form.get("email"), access: ACCESS_KEYS.map((k) => form.get(`access_${k}`)).filter(Boolean) });
const TAKEN = "This email already has a login.";

export async function addAdmin(form: FormData): Promise<Result> {
  await requireSuper();
  const parsed = read(form);
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const secret = password.safeParse(form.get("password"));
  if (!secret.success) return { error: s.firstError(secret.error) };
  const a = parsed.data;
  try {
    await rows("INSERT INTO users (name, email, access, role, password_hash) VALUES ($1, $2, $3, 'admin', $4)", [a.name, a.email, a.access, await hashPassword(secret.data)]);
  } catch (error) {
    if (brokenUnique(error)) return { error: TAKEN };
    throw error;
  }
  refresh();
  return { ok: `${a.name} can now log in with ${a.email}.` };
}

// Every change below is limited to role 'admin', so the superadmin can never be locked out from here.

export async function saveAdmin(id: number, form: FormData): Promise<Result> {
  await requireSuper();
  const parsed = read(form);
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const a = parsed.data;
  try {
    await rows("UPDATE users SET name = $2, email = $3, access = $4 WHERE id = $1 AND role = 'admin'", [s.id.parse(id), a.name, a.email, a.access]);
  } catch (error) {
    if (brokenUnique(error)) return { error: TAKEN };
    throw error;
  }
  refresh();
  return { ok: "Saved. It applies from their next click." };
}

export async function setAdminPassword(id: number, form: FormData): Promise<Result> {
  await requireSuper();
  const secret = password.safeParse(form.get("password"));
  if (!secret.success) return { error: s.firstError(secret.error) };
  const hash = await hashPassword(secret.data);
  await transaction(async (db) => {
    const done = await db.query("UPDATE users SET password_hash = $2, must_change_password = true WHERE id = $1 AND role = 'admin' RETURNING id", [s.id.parse(id), hash]);
    await db.query("DELETE FROM sessions WHERE user_id = ANY($1)", [done.rows.map((r) => r.id)]);
  });
  refresh();
  return { ok: "New password set. They have been signed out everywhere." };
}

export async function setAdminActive(id: number, form: FormData): Promise<Result> {
  await requireSuper();
  const active = form.get("active") === "yes";
  await transaction(async (db) => {
    const done = await db.query("UPDATE users SET active = $2 WHERE id = $1 AND role = 'admin' RETURNING id", [s.id.parse(id), active]);
    if (!active) await db.query("DELETE FROM sessions WHERE user_id = ANY($1)", [done.rows.map((r) => r.id)]);
  });
  refresh();
  return {};
}
