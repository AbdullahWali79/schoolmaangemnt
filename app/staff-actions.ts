"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/app/actions";
import { canEdit } from "@/lib/access";
import { requireEdit } from "@/lib/auth";
import { brokenLink, brokenUnique, one, rows, transaction } from "@/lib/db";
import { count, monthName, today } from "@/lib/format";
import { savePhoto } from "@/lib/photo";
import * as s from "@/lib/schemas";

const fields = (form: FormData) => Object.fromEntries(form);
const refresh = () => revalidatePath("/", "layout");

/* ---------- classes and sections ---------- */

const className = s.text("Class name", 40);
const sectionName = s.text("Section name", 20).transform((v) => v.toUpperCase());

export async function addClass(form: FormData): Promise<Result> {
  await requireEdit("classes");
  const parsed = z.object({ name: className, after: z.coerce.number().int().min(0), monthly_fee: s.rupees, admission_fee: s.rupees }).safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const c = parsed.data;
  try {
    await transaction(async (db) => {
      const place = (await db.query("SELECT COALESCE((SELECT sort_order FROM classes WHERE id = $1), 0) + 1 AS n", [c.after])).rows[0].n;
      // Two steps, because each position may be used only once at any moment.
      await db.query("UPDATE classes SET sort_order = -sort_order - 1 WHERE sort_order >= $1", [place]);
      await db.query("UPDATE classes SET sort_order = -sort_order WHERE sort_order < 0");
      await db.query("INSERT INTO classes (name, sort_order, monthly_fee, admission_fee) VALUES ($1, $2, $3, $4)", [c.name, place, c.monthly_fee, c.admission_fee]);
    });
  } catch (error) {
    if (brokenUnique(error)) return { error: `${c.name} already exists.` };
    throw error;
  }
  refresh();
  return { ok: `${c.name} added.` };
}

export async function renameClass(id: number, form: FormData): Promise<Result> {
  await requireEdit("classes");
  const parsed = className.safeParse(form.get("name"));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  try {
    await rows("UPDATE classes SET name = $2 WHERE id = $1", [s.id.parse(id), parsed.data]);
  } catch (error) {
    if (brokenUnique(error)) return { error: `${parsed.data} already exists.` };
    throw error;
  }
  refresh();
  return { ok: "Name saved." };
}

export async function deleteClass(id: number): Promise<Result> {
  await requireEdit("classes");
  try {
    await rows("DELETE FROM classes WHERE id = $1", [s.id.parse(id)]);
  } catch (error) {
    if (brokenLink(error)) return { error: "This class has students (or former students) or yearly charges, so it cannot be deleted. Move the students and remove the charges first." };
    throw error;
  }
  refresh();
  return {};
}

export async function addSection(classId: number, form: FormData): Promise<Result> {
  await requireEdit("classes");
  const parsed = sectionName.safeParse(form.get("name"));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  try {
    await rows("INSERT INTO sections (class_id, name) VALUES ($1, $2)", [s.id.parse(classId), parsed.data]);
  } catch (error) {
    if (brokenUnique(error)) return { error: `Section ${parsed.data} already exists.` };
    throw error;
  }
  refresh();
  return { ok: `Section ${parsed.data} added.` };
}

export async function deleteSection(id: number): Promise<Result> {
  await requireEdit("classes");
  try {
    await rows("DELETE FROM sections WHERE id = $1", [s.id.parse(id)]);
  } catch (error) {
    if (brokenLink(error)) return { error: "This section has students. Move them to another section first." };
    throw error;
  }
  refresh();
  return {};
}

/* ---------- teachers ---------- */

// Only the name, father's name and WhatsApp number are needed. The rest can be filled in later.
const teacherSchema = z.object({
  name: s.text("Teacher's name"),
  father_name: s.text("Father's or husband's name"),
  cnic: z.preprocess((v) => s.digits(v) || null, s.idCard("CNIC or B-Form number").nullable()),
  phone: s.whatsapp,
  designation: s.optional(60),
  qualification: s.optional(),
  address: s.optional(400),
  joining_date: z.preprocess((v) => v || null, s.isoDate.nullable()),
  monthly_salary: s.rupees,
  photo: s.photo,
});
const KEYS = ["name", "father_name", "cnic", "phone", "designation", "qualification", "address", "joining_date", "monthly_salary"] as const;

export async function saveTeacher(id: number | null, form: FormData): Promise<Result> {
  const user = await requireEdit("teachers");
  const parsed = teacherSchema.safeParse(canEdit(user, "salaries") ? fields(form) : { ...fields(form), monthly_salary: 0 });
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  // Without salaries access the pay is left as it is.
  const keys = KEYS.filter((k) => k !== "monthly_salary" || id === null || canEdit(user, "salaries"));
  const values = keys.map((k) => parsed.data[k]);
  try {
    const row = await transaction(async (db) => {
      const saved: { id: number } | undefined = (id === null
        ? await db.query(`INSERT INTO teachers (${keys.join(", ")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`, values)
        : await db.query(`UPDATE teachers SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")} WHERE id = $1 RETURNING id`, [s.id.parse(id), ...values])).rows[0];
      if (saved) await savePhoto(db, "teacher", saved.id, parsed.data.photo);
      return saved;
    });
    refresh();
    return row ? { go: `/teachers/${row.id}` } : { error: "Teacher not found." };
  } catch (error) {
    if (brokenUnique(error)) return { error: "A teacher with this CNIC or B-Form number is already in the list." };
    throw error;
  }
}

export async function setTeacherStatus(id: number, form: FormData): Promise<Result> {
  await requireEdit("teachers");
  const left = form.get("status") === "left";
  await transaction(async (db) => {
    await db.query("UPDATE teachers SET status = $2, left_on = $3 WHERE id = $1", [s.id.parse(id), left ? "left" : "active", left ? today() : null]);
    if (left) await db.query("DELETE FROM teacher_classes WHERE teacher_id = $1", [id]); // frees the classes for someone else
  });
  refresh();
  return { ok: left ? "Marked as left." : "Teacher is active again." };
}

/** Removes a former teacher for good, with attendance, salaries, payments and picture. Current ones are marked as left first. */
export async function deleteTeacher(id: number): Promise<Result> {
  const user = await requireEdit("teachers");
  const error = await transaction(async (db) => {
    const key = [s.id.parse(id)];
    const found = (await db.query("SELECT status FROM teachers WHERE id = $1 FOR UPDATE", key)).rows[0];
    if (!found) return undefined; // already deleted
    if (found.status !== "left") return "Mark this person as left school first.";
    const pay = (await db.query("SELECT EXISTS (SELECT 1 FROM salaries WHERE teacher_id = $1) OR EXISTS (SELECT 1 FROM salary_payments WHERE teacher_id = $1) AS found", key)).rows[0].found;
    if (pay && !canEdit(user, "salaries")) return "This person has salary records. Only someone who can edit salaries can delete them.";
    for (const table of ["salary_payments", "salaries", "teacher_attendance"]) await db.query(`DELETE FROM ${table} WHERE teacher_id = $1`, key);
    await db.query("DELETE FROM teachers WHERE id = $1", key); // classes and picture go with it
    return undefined;
  });
  refresh();
  return { error };
}

const assignSchema = z.object({
  class_id: z.coerce.number("Choose a class").int().positive("Choose a class"),
  section: s.optional(20),
  subject: s.optional(60),
  incharge: z.literal("yes").optional(),
});

export async function assignClass(teacherId: number, form: FormData): Promise<Result> {
  await requireEdit("teachers");
  const parsed = assignSchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const a = parsed.data;
  try {
    await rows("INSERT INTO teacher_classes (teacher_id, class_id, section, subject, incharge) VALUES ($1, $2, $3, $4, $5)",
      [s.id.parse(teacherId), a.class_id, a.section, a.subject, a.incharge === "yes"]);
  } catch (error) {
    const name = brokenUnique(error);
    if (name?.includes("incharge")) return { error: "This class already has an incharge. Remove that one first, or assign without incharge." };
    if (name) return { error: "This teacher already has that class and subject." };
    if (brokenLink(error)) return { error: "That section is not in the chosen class." };
    throw error;
  }
  refresh();
  return { ok: "Class assigned." };
}

export async function unassignClass(id: number): Promise<Result> {
  await requireEdit("teachers");
  await rows("DELETE FROM teacher_classes WHERE id = $1", [s.id.parse(id)]);
  refresh();
  return {};
}

/* ---------- attendance ---------- */

const statusSchema = z.enum(["Present", "Absent", "Leave", "Half day"]);

export async function saveAttendance(day: string, form: FormData): Promise<Result> {
  await requireEdit("teachers");
  const date = s.isoDate.safeParse(day);
  if (!date.success || date.data > today()) return { error: "Choose today or an earlier date." };
  const ids: number[] = [], marks: string[] = [];
  for (const [key, value] of form) {
    const id = key.match(/^t(\d{1,9})$/)?.[1];
    const mark = statusSchema.safeParse(value);
    if (id && mark.success) { ids.push(Number(id)); marks.push(mark.data); }
  }
  await rows(
    `INSERT INTO teacher_attendance (teacher_id, day, status) SELECT a.id, $1::date, a.status FROM unnest($2::int[], $3::text[]) AS a(id, status) JOIN teachers t ON t.id = a.id
     ON CONFLICT (teacher_id, day) DO UPDATE SET status = EXCLUDED.status`, [date.data, ids, marks]);
  refresh();
  return { ok: `Saved for ${count(ids.length, "teacher", "teachers")}.` };
}

/* ---------- salaries ---------- */

export async function addSalaries(form: FormData): Promise<Result> {
  await requireEdit("salaries");
  const parsed = s.month.safeParse(form.get("month"));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const added = await rows(
    `INSERT INTO salaries (teacher_id, month, base) SELECT id, $1, monthly_salary FROM teachers
     WHERE status = 'active' AND monthly_salary > 0 AND (joining_date IS NULL OR joining_date < ($1 || '-01')::date + interval '1 month')
     ON CONFLICT (teacher_id, month) DO NOTHING RETURNING id`, [parsed.data]);
  refresh();
  return { ok: added.length ? `${monthName(parsed.data)}: salary added for ${count(added.length, "teacher", "teachers")}.` : `${monthName(parsed.data)}: nothing new to add.` };
}

export async function saveSalary(id: number, form: FormData): Promise<Result> {
  await requireEdit("salaries");
  const parsed = z.object({ base: s.rupees, bonus: s.rupees, deduction: s.rupees, note: s.optional() }).safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const v = parsed.data;
  if (v.deduction > v.base + v.bonus) return { error: "The deduction is more than the salary." };
  await rows("UPDATE salaries SET base = $2, bonus = $3, deduction = $4, note = $5 WHERE id = $1", [s.id.parse(id), v.base, v.bonus, v.deduction, v.note]);
  refresh();
  return { ok: "Salary saved." };
}

export async function deleteSalary(id: number): Promise<Result> {
  await requireEdit("salaries");
  await rows("DELETE FROM salaries WHERE id = $1", [s.id.parse(id)]);
  refresh();
  return {};
}

const paySchema = z.object({
  amount: s.rupees.refine((n) => n > 0, "Enter the amount paid"),
  method: z.enum(["Cash", "Bank", "JazzCash", "Easypaisa"], "Choose how it was paid"),
  paid_on: s.isoDate.refine((d) => d <= today(), "Payment date cannot be in the future"),
  note: s.optional(),
  request_key: z.uuid(),
});

/** Records money given to a teacher. More than is owed counts as an advance. */
export async function paySalary(teacherId: number, form: FormData): Promise<Result> {
  const user = await requireEdit("salaries");
  const parsed = paySchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const p = parsed.data;
  await rows(
    `INSERT INTO salary_payments (teacher_id, amount, method, paid_on, note, request_key, paid_by)
     SELECT $1::int, $2::int, $3, $4::date, $5, $6::uuid, $7::int WHERE NOT EXISTS (SELECT 1 FROM salary_payments WHERE request_key = $6::uuid)
     ON CONFLICT (request_key) DO NOTHING`, [s.id.parse(teacherId), p.amount, p.method, p.paid_on, p.note, p.request_key, user.id]);
  const slip = await one<{ id: number }>("SELECT id FROM salary_payments WHERE request_key = $1", [p.request_key]);
  refresh();
  return { go: `/teachers/payments/${slip!.id}` };
}

export async function cancelSalaryPayment(id: number, form: FormData): Promise<Result> {
  await requireEdit("salaries");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { error: "Write why this payment is being cancelled." };
  await rows("UPDATE salary_payments SET cancelled_at = now(), cancel_reason = $2 WHERE id = $1 AND cancelled_at IS NULL", [s.id.parse(id), reason]);
  refresh();
  return { ok: "Payment cancelled." };
}

/** Removes the payment and its slip for good, cancelled or not. */
export async function deleteSalaryPayment(id: number): Promise<Result> {
  await requireEdit("salaries");
  await rows("DELETE FROM salary_payments WHERE id = $1", [s.id.parse(id)]);
  refresh();
  return {};
}
