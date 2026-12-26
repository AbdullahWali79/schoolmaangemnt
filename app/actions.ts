"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { canEdit } from "@/lib/access";
import { endSession, requireEdit, requireUser, startSession } from "@/lib/auth";
import { billInstallments, billMonth, billNewStudents, billYear, rebillPlans } from "@/lib/billing";
import { brokenLink, brokenUnique, one, rows, transaction, type Db } from "@/lib/db";
import { monthName, today } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/password.mjs";
import { savePhoto } from "@/lib/photo";
import * as s from "@/lib/schemas";

export type Result = { error?: string; ok?: string; go?: string };

const fields = (form: FormData) => Object.fromEntries(form);
const refresh = () => revalidatePath("/", "layout");

/* ---------- login ---------- */

const DUMMY_HASH = `${"0".repeat(32)}:${"0".repeat(128)}`;

export async function login(form: FormData): Promise<Result> {
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const ip = ((await headers()).get("cf-connecting-ip") ?? "local").slice(0, 60); // set by Cloudflare, visitors cannot fake it

  // The first password is short, so guessing has to be slow: 5 tries per address, 30 overall, every 15 minutes.
  const tries = await one<{ mine: number; everyone: number }>(
    `SELECT count(*) FILTER (WHERE ip = $2) AS mine, count(*) AS everyone
     FROM login_failures WHERE email = $1 AND at > now() - interval '15 minutes'`, [email, ip]);
  if (tries && (tries.mine >= 5 || tries.everyone >= 30)) return { error: "Too many wrong attempts. Try again after 15 minutes." };

  const user = await one<{ id: number; password_hash: string; active: boolean }>("SELECT id, password_hash, active FROM users WHERE email = $1", [email]);
  const matches = await verifyPassword(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !matches) {
    await rows("INSERT INTO login_failures (email, ip) VALUES ($1, $2)", [email, ip]);
    return { error: "Email or password is wrong." };
  }
  if (!user.active) return { error: "This login is blocked. Ask the superadmin." };
  await rows("DELETE FROM login_failures WHERE email = $1 AND ip = $2", [email, ip]);
  await startSession(user.id);
  return { go: "/" };
}

export async function logout(): Promise<Result> {
  await endSession();
  return { go: "/login" };
}

export async function changePassword(form: FormData): Promise<Result> {
  const user = await requireUser();
  const next = String(form.get("next") ?? "");
  if (next.length < 8 || next.length > 200) return { error: "New password must have at least 8 characters." };
  if (next !== form.get("confirm")) return { error: "The two new passwords do not match." };
  const row = await one<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!row || !(await verifyPassword(String(form.get("current") ?? "").slice(0, 200), row.password_hash))) return { error: "Current password is wrong." };
  const hash = await hashPassword(next);
  await transaction(async (db) => {
    await db.query("UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2", [hash, user.id]);
    await db.query("DELETE FROM sessions WHERE user_id = $1", [user.id]); // signs out every other device
  });
  await startSession(user.id);
  refresh();
  return { ok: "Password changed. Other devices have been signed out." };
}

/* ---------- families and admissions ---------- */

export type FamilyMatch = { id: number; father_name: string; father_cnic: string; phone: string; address: string; children: string[] };

export async function findFamilies(search: string): Promise<FamilyMatch[]> {
  await requireEdit("students");
  const term = String(search).trim().slice(0, 80);
  if (term.length < 3) return [];
  const digits = term.replace(/\D/g, "");
  return rows<FamilyMatch>(
    `SELECT f.id, f.father_name, f.father_cnic, COALESCE(f.whatsapp, f.father_phone) AS phone, f.address,
       COALESCE((SELECT array_agg(st.name || ' (' || c.name || ')' ORDER BY c.sort_order DESC)
                 FROM students st JOIN classes c ON c.id = st.class_id WHERE st.family_id = f.id AND st.status = 'active'), '{}') AS children
     FROM families f
     WHERE strpos(lower(f.father_name), lower($1)) > 0
        OR ($2 <> '' AND (strpos(replace(f.father_cnic, '-', ''), $2) > 0 OR strpos(f.whatsapp, $2) > 0 OR strpos(f.father_phone, $2) > 0))
        OR EXISTS (SELECT 1 FROM students st WHERE st.family_id = f.id AND strpos(lower(st.name), lower($1)) > 0)
     ORDER BY f.father_name LIMIT 8`, [term, digits.length >= 3 ? digits : ""]);
}

const list = (n: number, from = 1) => Array.from({ length: n }, (_, i) => `$${i + from}`).join(", ");

const uniqueMessage = (error: unknown) => {
  const name = brokenUnique(error);
  if (brokenLink(error)) return "That section is not in the chosen class. Choose the section again.";
  if (name?.includes("father_cnic")) return "This father's CNIC already has a family record. Link the child to that family instead.";
  if (name?.includes("b_form")) return "A student with this B-Form number is already admitted.";
  return undefined;
};

/** Thrown inside the transaction so nothing from the form is kept. */
class AlreadyAdmitted extends Error {}

const admissionSchema = z.object({
  familyId: s.id.nullable(),
  family: z.unknown(),
  admission_date: s.isoDate,
  children: z.array(z.unknown()).min(1, "Add at least one child").max(10, "Add at most 10 children at once"),
  bill: z.object({ admission: z.boolean(), month: z.boolean(), year: z.boolean() }),
});

export async function admit(input: unknown): Promise<Result> {
  const user = await requireEdit("students");
  const parsed = admissionSchema.safeParse(input);
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const { familyId, admission_date, bill } = parsed.data;

  let family: z.infer<typeof s.familySchema> | undefined;
  if (familyId === null) {
    const f = s.familySchema.safeParse(parsed.data.family);
    if (!f.success) return { error: `Family: ${s.firstError(f.error)}` };
    family = f.data;
  }
  const children: z.infer<typeof s.studentSchema>[] = [];
  for (const [i, raw] of parsed.data.children.entries()) {
    const c = s.studentSchema.safeParse(raw);
    if (!c.success) return { error: `Child ${i + 1}: ${s.firstError(c.error)}` };
    if (c.data.dob >= admission_date) return { error: `Child ${i + 1}: Date of birth must be before the admission date` };
    if (!canEdit(user, "fees")) c.data.monthly_concession = 0; // a concession lowers the fee, so it needs fees access
    children.push(c.data);
  }

  try {
    const target = await transaction<Result>(async (db) => {
      let fid = familyId;
      if (family) {
        const values = s.familyFields.map((k) => family[k]);
        fid = (await db.query(`INSERT INTO families (${s.familyFields.join(", ")}) VALUES (${list(values.length)}) RETURNING id`, values)).rows[0].id;
      } else if ((await db.query("SELECT 1 FROM families WHERE id = $1 FOR UPDATE", [fid])).rows.length === 0) {
        return { error: "That family was not found. Search again." };
      }
      const ids: number[] = [];
      for (const child of children) {
        const same = await db.query("SELECT 1 FROM students WHERE family_id = $1 AND lower(name) = lower($2) AND dob = $3", [fid, child.name, child.dob]);
        if (same.rows.length > 0) throw new AlreadyAdmitted(child.name);
        const values = [fid, admission_date, ...s.studentFields.map((k) => child[k])];
        const id = (await db.query(
          `INSERT INTO students (family_id, admission_date, ${s.studentFields.join(", ")}) VALUES (${list(values.length)}) RETURNING id`, values)).rows[0].id;
        await savePhoto(db, "student", id, child.photo);
        ids.push(id);
      }
      await billNewStudents(db, ids, admission_date, bill);
      return { go: `/families/${fid}` };
    });
    refresh();
    return target;
  } catch (error) {
    if (error instanceof AlreadyAdmitted) return { error: `${error.message} is already admitted in this family with the same date of birth.` };
    const message = uniqueMessage(error);
    if (message) return { error: message };
    throw error;
  }
}

async function update(db: Db, table: "families" | "students", keys: readonly string[], data: Record<string, unknown>, id: number) {
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(", ");
  await db.query(`UPDATE ${table} SET ${sets} WHERE id = $1`, [id, ...keys.map((k) => data[k])]);
}

export async function saveFamily(id: number, form: FormData): Promise<Result> {
  await requireEdit("students");
  const parsed = s.familySchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  try {
    await transaction((db) => update(db, "families", s.familyFields, parsed.data, s.id.parse(id)));
  } catch (error) {
    if (brokenUnique(error)) return { error: "Another family already has this CNIC." };
    throw error;
  }
  refresh();
  return { go: `/families/${id}` };
}

export async function saveStudent(id: number, form: FormData): Promise<Result> {
  const user = await requireEdit("students");
  const parsed = s.studentSchema.safeParse({ monthly_concession: 0, ...fields(form) });
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  try {
    await transaction(async (db) => {
      await update(db, "students", s.studentFields.filter((k) => k !== "monthly_concession" || canEdit(user, "fees")), parsed.data, s.id.parse(id));
      await savePhoto(db, "student", id, parsed.data.photo);
    });
  } catch (error) {
    const message = uniqueMessage(error);
    if (message) return { error: message };
    throw error;
  }
  refresh();
  return { go: `/students/${id}` };
}

export async function setStudentStatus(id: number, form: FormData): Promise<Result> {
  await requireEdit("students");
  const left = form.get("status") === "left";
  await rows("UPDATE students SET status = $2, left_on = $3 WHERE id = $1", [s.id.parse(id), left ? "left" : "active", left ? today() : null]);
  refresh();
  return { ok: left ? "Marked as left. No new fees will be added." : "Student is active again." };
}

/* ---------- fees ---------- */

export async function addMonthlyFees(form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = s.month.safeParse(form.get("month"));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const [added, parts] = await transaction(async (db) => [await billMonth(db, parsed.data), await billInstallments(db, parsed.data)]);
  refresh();
  return { ok: added || parts ? `${monthName(parsed.data)}: fee added for ${added} students${parts ? `, with ${parts} yearly installments` : ""}.` : `${monthName(parsed.data)}: nothing new to add. Everyone is already billed, or class fees are not set.` };
}

const paymentSchema = z.object({
  amount: s.rupees.refine((n) => n > 0, "Enter the amount received"),
  method: z.enum(["Cash", "Bank", "JazzCash", "Easypaisa"], "Choose how it was paid"),
  paid_on: s.isoDate.refine((d) => d <= today(), "Payment date cannot be in the future"),
  note: z.string().trim().max(200, "Note is too long").transform((v) => v || null),
  request_key: z.uuid(),
});

export async function receivePayment(familyId: number, form: FormData): Promise<Result> {
  const user = await requireEdit("fees");
  const parsed = paymentSchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const p = parsed.data;
  // The same form sent twice returns the first receipt instead of taking the money again.
  await rows(
    `INSERT INTO payments (family_id, amount, method, paid_on, note, request_key, received_by)
     SELECT $1::int, $2::int, $3, $4::date, $5, $6::uuid, $7::int
     WHERE NOT EXISTS (SELECT 1 FROM payments WHERE request_key = $6::uuid) -- a resend must not use up a receipt number
     ON CONFLICT (request_key) DO NOTHING`,
    [s.id.parse(familyId), p.amount, p.method, p.paid_on, p.note, p.request_key, user.id]);
  const receipt = await one<{ id: number }>("SELECT id FROM payments WHERE request_key = $1", [p.request_key]);
  refresh();
  return { go: `/receipts/${receipt!.id}` };
}

export async function cancelPayment(id: number, form: FormData): Promise<Result> {
  await requireEdit("fees");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { error: "Write why this receipt is being cancelled." };
  await rows("UPDATE payments SET cancelled_at = now(), cancel_reason = $2 WHERE id = $1 AND cancelled_at IS NULL", [s.id.parse(id), reason]);
  refresh();
  return { ok: "Receipt cancelled." };
}

export async function setWaived(chargeId: number, form: FormData): Promise<Result> {
  await requireEdit("fees");
  await rows("UPDATE charges SET waived_at = CASE WHEN $2 THEN now() END WHERE id = $1", [s.id.parse(chargeId), form.get("waive") === "yes"]);
  refresh();
  return {};
}

/** Yearly installments are changed through their plan, otherwise the next month's billing would add them back. */
export async function deleteCharge(chargeId: number): Promise<Result> {
  await requireEdit("fees");
  await rows("DELETE FROM charges WHERE id = $1 AND kind <> 'yearly'", [s.id.parse(chargeId)]);
  refresh();
  return {};
}

/** Thrown inside the transaction so the old fees come back. */
class NothingToBill extends Error {}

/** Replaces one family's fee for a month, using today's class fees and concessions. */
export async function regenerateMonth(familyId: number, form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = s.month.safeParse(form.get("month"));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const month = parsed.data;
  try {
    const added = await transaction(async (db) => {
      const ids = (await db.query("SELECT id FROM students WHERE family_id = $1 AND status = 'active' FOR UPDATE", [s.id.parse(familyId)])).rows.map((r) => r.id);
      await db.query("DELETE FROM charges WHERE student_id = ANY($1) AND kind = 'monthly' AND ref = $2", [ids, month]);
      const count = await billMonth(db, month, ids);
      if (count === 0) throw new NothingToBill();
      await billInstallments(db, month, ids);
      return count;
    });
    refresh();
    return { ok: `${monthName(month)}: new fee made for ${added} children.` };
  } catch (error) {
    if (error instanceof NothingToBill) return { error: "No fee could be made. Check the class fee in Settings and the children's admission dates." };
    throw error;
  }
}

const otherChargeSchema = z.object({
  student_id: z.coerce.number("Choose a child").int().positive("Choose a child"),
  title: z.string().trim().min(1, "Write what the charge is for").max(100, "Title is too long"),
  amount: s.rupees.refine((n) => n > 0, "Enter an amount"),
  request_key: z.uuid(),
});

/** One-off charges, including dues carried over from the old register. */
export async function addOtherCharge(familyId: number, form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = otherChargeSchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const c = parsed.data;
  await rows(
    `INSERT INTO charges (family_id, student_id, kind, ref, title, gross, due_date)
     SELECT family_id, id, 'other', $3, $4, $5, $6 FROM students WHERE id = $1 AND family_id = $2
     ON CONFLICT (student_id, kind, ref) DO NOTHING`,
    [c.student_id, s.id.parse(familyId), c.request_key, c.title, c.amount, today()]);
  refresh();
  return { ok: "Charge added." };
}

/* ---------- yearly charges ---------- */

const installments = z.coerce.number("Choose the number of months").int().min(1, "Choose at least 1 month").max(12, "Choose at most 12 months");
const splits = (v: { amount: number; installments: number }) => v.amount >= v.installments;
const tooSmall = "The amount is too small for that many months";

const yearlySchema = z.object({
  session: s.session,
  title: z.string().trim().min(1, "Write the name of the charge").max(80, "Name is too long"),
  amount: s.rupees.refine((n) => n > 0, "Enter an amount"),
  due_date: s.isoDate,
  installments,
});

export async function addYearlyCharge(form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = yearlySchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const classes = z.array(s.id).min(1, "Choose at least one class").safeParse(form.getAll("class_id"));
  if (!classes.success) return { error: "Choose at least one class" };
  const y = parsed.data;
  if (!splits(y)) return { error: tooSmall };
  try {
    await rows(
      `INSERT INTO yearly_charges (session, title, class_id, amount, due_date, installments)
       SELECT $1, $2, id, $3, $4, $6 FROM classes WHERE id = ANY($5)`, [y.session, y.title, y.amount, y.due_date, classes.data, y.installments]);
  } catch (error) {
    if (brokenUnique(error)) return { error: `"${y.title}" is already set for one of these classes in ${y.session}.` };
    throw error;
  }
  refresh();
  return { ok: `${y.title} saved for ${classes.data.length} classes. It is not on student accounts until you add it below.` };
}

export async function removeYearlyCharge(id: number): Promise<Result> {
  await requireEdit("fees");
  const gone = await rows(
    `DELETE FROM yearly_charges y WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM yearly_plans WHERE yearly_charge_id = y.id) RETURNING id`, [s.id.parse(id)]);
  if (gone.length === 0) return { error: "Already on student accounts, so it cannot be removed. Change it, or waive it per student instead." };
  refresh();
  return {};
}

export async function applyYearlyCharges(form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = s.session.safeParse(form.get("session"));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const added = await transaction((db: Db) => billYear(db, parsed.data, today().slice(0, 7)));
  refresh();
  return { ok: added ? `${added} yearly charges added. Installments due by this month are on accounts now; the rest come with each monthly fee.` : "Nothing new to add. Everyone is already billed." };
}

const planSchema = z.object({ amount: s.rupees.refine((n) => n > 0, "Enter an amount"), installments, due_date: s.isoDate })
  .refine(splits, tooSmall);

/** Changes the yearly charge of a class (or every class with that charge) and of its students, except those changed by hand. */
export async function saveYearlyCharge(id: number, form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = planSchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const y = parsed.data;
  const changed = await transaction(async (db) => {
    const charges = (await db.query(
      `UPDATE yearly_charges y SET amount = $2, installments = $3, due_date = $4 FROM yearly_charges one
       WHERE one.id = $1 AND (y.id = one.id OR ($5 AND y.session = one.session AND y.title = one.title)) RETURNING y.id`,
      [s.id.parse(id), y.amount, y.installments, y.due_date, form.get("all") === "yes"])).rows.map((r) => r.id);
    const plans = (await db.query(
      `UPDATE yearly_plans p SET total = $2, installments = $3, start_date = GREATEST($4::date, st.admission_date)
       FROM students st WHERE st.id = p.student_id AND NOT p.custom AND p.yearly_charge_id = ANY($1) RETURNING p.id`,
      [charges, y.amount, y.installments, y.due_date])).rows.map((r) => r.id);
    if (plans.length) await rebillPlans(db, plans, today().slice(0, 7));
    return plans.length;
  });
  refresh();
  return { ok: `Saved. ${changed} students updated.` };
}

/** Changes the yearly charge of one student only. */
export async function savePlan(id: number, form: FormData): Promise<Result> {
  await requireEdit("fees");
  const parsed = planSchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const p = parsed.data, planId = s.id.parse(id);
  await transaction(async (db) => {
    await db.query("UPDATE yearly_plans SET total = $2, installments = $3, start_date = $4, custom = true WHERE id = $1", [planId, p.amount, p.installments, p.due_date]);
    await rebillPlans(db, [planId], today().slice(0, 7));
  });
  refresh();
  return { ok: "Saved for this child." };
}

/* ---------- class fees ---------- */

export async function saveClassFees(form: FormData): Promise<Result> {
  await requireEdit("classes");
  const classes = await rows<{ id: number; name: string }>("SELECT id, name FROM classes ORDER BY sort_order");
  const next: [number, number, number][] = [];
  for (const c of classes) {
    const monthly = s.rupees.safeParse(form.get(`monthly_${c.id}`));
    const admission = s.rupees.safeParse(form.get(`admission_${c.id}`));
    if (!monthly.success) return { error: `${c.name}: ${s.firstError(monthly.error)}` };
    if (!admission.success) return { error: `${c.name}: ${s.firstError(admission.error)}` };
    next.push([c.id, monthly.data, admission.data]);
  }
  await transaction(async (db) => {
    for (const row of next) await db.query("UPDATE classes SET monthly_fee = $2, admission_fee = $3 WHERE id = $1", row);
  });
  refresh();
  return { ok: "Class fees saved. Fees already on accounts stay as they were." };
}
