"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Result } from "@/app/actions";
import { requireEdit } from "@/lib/auth";
import { brokenLink, brokenUnique, rows } from "@/lib/db";
import { rs, showDate, today } from "@/lib/format";
import * as s from "@/lib/schemas";

const fields = (form: FormData) => Object.fromEntries(form);
const refresh = () => revalidatePath("/", "layout");

const expenseSchema = z.object({
  category_id: z.coerce.number("Choose a category").int().positive("Choose a category"),
  title: s.text("What it was for", 200),
  amount: s.rupees.refine((n) => n > 0, "Enter the amount spent"),
  spent_on: s.isoDate.refine((d) => d <= today(), "Date cannot be in the future"),
  method: z.enum(["Cash", "Bank", "JazzCash", "Easypaisa"], "Choose how it was paid"),
  paid_to: s.optional(120),
  bill_no: s.optional(40),
});
const NO_CATEGORY = "That category was deleted. Reload the page and choose another.";

export async function addExpense(form: FormData): Promise<Result> {
  const user = await requireEdit("expenses");
  const parsed = expenseSchema.extend({ request_key: z.uuid() }).safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const e = parsed.data;
  try {
    // The same form sent twice is saved once.
    const added = await rows(
      `INSERT INTO expenses (category_id, title, amount, spent_on, method, paid_to, bill_no, request_key, added_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (request_key) DO NOTHING RETURNING id`,
      [e.category_id, e.title, e.amount, e.spent_on, e.method, e.paid_to, e.bill_no, e.request_key, user.id]);
    refresh();
    return { ok: added.length ? `${rs(e.amount)} saved for ${showDate(e.spent_on)}.` : "This expense was already saved. Check it in the list below." };
  } catch (error) {
    if (brokenLink(error)) return { error: NO_CATEGORY };
    throw error;
  }
}

export async function saveExpense(id: number, form: FormData): Promise<Result> {
  const user = await requireEdit("expenses");
  const parsed = expenseSchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  const e = parsed.data;
  try {
    const saved = await rows(
      `UPDATE expenses SET category_id = $2, title = $3, amount = $4, spent_on = $5, method = $6, paid_to = $7, bill_no = $8, changed_by = $9
       WHERE id = $1 AND cancelled_at IS NULL RETURNING id`,
      [s.id.parse(id), e.category_id, e.title, e.amount, e.spent_on, e.method, e.paid_to, e.bill_no, user.id]);
    if (saved.length === 0) return { error: "This expense was cancelled, so it cannot be changed." };
  } catch (error) {
    if (brokenLink(error)) return { error: NO_CATEGORY };
    throw error;
  }
  refresh();
  return { ok: "Saved." };
}

export async function cancelExpense(id: number, form: FormData): Promise<Result> {
  const user = await requireEdit("expenses");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200);
  if (!reason) return { error: "Write why this expense is being cancelled." };
  await rows("UPDATE expenses SET cancelled_at = now(), cancel_reason = $2, changed_by = $3 WHERE id = $1 AND cancelled_at IS NULL", [s.id.parse(id), reason, user.id]);
  refresh();
  return { ok: "Expense cancelled." };
}

/* ---------- categories ---------- */

const categorySchema = z.object({ name: s.text("Category name", 60), urdu: s.optional(60) });

export async function addCategory(form: FormData): Promise<Result> {
  await requireEdit("expenses");
  const parsed = categorySchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  try {
    await rows("INSERT INTO expense_categories (name, urdu) VALUES ($1, $2)", [parsed.data.name, parsed.data.urdu]);
  } catch (error) {
    if (brokenUnique(error)) return { error: `${parsed.data.name} already exists.` };
    throw error;
  }
  refresh();
  return { ok: `${parsed.data.name} added.` };
}

export async function saveCategory(id: number, form: FormData): Promise<Result> {
  await requireEdit("expenses");
  const parsed = categorySchema.safeParse(fields(form));
  if (!parsed.success) return { error: s.firstError(parsed.error) };
  try {
    await rows("UPDATE expense_categories SET name = $2, urdu = $3 WHERE id = $1", [s.id.parse(id), parsed.data.name, parsed.data.urdu]);
  } catch (error) {
    if (brokenUnique(error)) return { error: `${parsed.data.name} already exists.` };
    throw error;
  }
  refresh();
  return { ok: "Saved." };
}

export async function deleteCategory(id: number): Promise<Result> {
  await requireEdit("expenses");
  try {
    await rows("DELETE FROM expense_categories WHERE id = $1", [s.id.parse(id)]);
  } catch (error) {
    if (brokenLink(error)) return { error: "Expenses are saved under it, so it cannot be deleted. Change its name instead." };
    throw error;
  }
  refresh();
  return {};
}
