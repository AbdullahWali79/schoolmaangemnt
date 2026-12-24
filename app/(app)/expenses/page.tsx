import { randomUUID } from "node:crypto";
import Link from "next/link";
import { addExpense, cancelExpense, saveExpense } from "@/app/expense-actions";
import { ActionForm, PrintButton } from "@/components/action-form";
import { defaults, Field } from "@/components/fields";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { toId } from "@/lib/family";
import { count, monthName, rs, showDate, today } from "@/lib/format";
import { month as monthSchema } from "@/lib/schemas";

type Category = { id: number; name: string; urdu: string | null };
type Expense = {
  id: number; category_id: number; category: string; title: string; amount: number; spent_on: string; method: string; paid_to: string | null; bill_no: string | null;
  added_by: string; changed_by: string | null; cancelled: boolean; cancel_reason: string | null;
};

/** Without a saved expense the category is left empty, so it is chosen each time and not by accident. */
function ExpenseFields({ categories, expense }: { categories: Category[]; expense?: Expense }) {
  const bind = defaults(expense ?? { spent_on: today(), method: "Cash" });
  return (
    <div className="grid">
      <Field label="Category" urdu="خرچے کی قسم" required><select {...bind("category_id")} required><option value="">Choose</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}{c.urdu && ` · ${c.urdu}`}</option>)}</select></Field>
      <Field label="Amount (Rs)" urdu="رقم" required><input type="number" min={1} step={1} {...bind("amount")} required /></Field>
      <Field label="What it was for" urdu="تفصیل" required wide><input {...bind("title")} required maxLength={200} placeholder="Class 5 syllabus, 30 sets" /></Field>
      <Field label="Date" urdu="تاریخ" required><input type="date" max={today()} {...bind("spent_on")} required /></Field>
      <Field label="Paid by" urdu="ادائیگی کا طریقہ"><select {...bind("method")}><option>Cash</option><option>Bank</option><option>JazzCash</option><option>Easypaisa</option></select></Field>
      <Field label="Shop or person" urdu="دکان یا شخص"><input {...bind("paid_to")} maxLength={120} /></Field>
      <Field label="Bill number" urdu="بل نمبر"><input {...bind("bill_no")} maxLength={40} /></Field>
    </div>
  );
}

export default async function Expenses({ searchParams }: { searchParams: Promise<{ month?: string | string[]; category?: string | string[] }> }) {
  const edit = canEdit(await requireAccess("expenses"), "expenses");
  const query = await searchParams, date = today();
  const asked = monthSchema.safeParse(query.month);
  const month = asked.success ? asked.data : date.slice(0, 7);
  const [categories, all] = await Promise.all([
    rows<Category>("SELECT id, name, urdu FROM expense_categories ORDER BY name = 'Other', id"),
    rows<Expense>(
      `SELECT e.id, e.category_id, c.name AS category, e.title, e.amount, e.spent_on, e.method, e.paid_to, e.bill_no,
         a.name AS added_by, ch.name AS changed_by, e.cancelled_at IS NOT NULL AS cancelled, e.cancel_reason
       FROM expenses e JOIN expense_categories c ON c.id = e.category_id JOIN users a ON a.id = e.added_by LEFT JOIN users ch ON ch.id = e.changed_by
       WHERE to_char(e.spent_on, 'YYYY-MM') = $1 ORDER BY e.spent_on DESC, e.id DESC`, [month]),
  ]);
  const chosen = categories.find((c) => c.id === toId(String(query.category ?? "")));
  const sum = (list: Expense[]) => list.reduce((n, e) => n + (e.cancelled ? 0 : e.amount), 0);
  const shown = chosen ? all.filter((e) => e.category_id === chosen.id) : all;
  const days = [...Map.groupBy(shown, (e) => e.spent_on)];
  const byCategory = [...Map.groupBy(all.filter((e) => !e.cancelled), (e) => e.category_id)].map(([id, list]) => ({ id, name: list[0].category, entries: list.length, total: sum(list) })).sort((a, b) => b.total - a.total);
  const link = (category?: number) => `/expenses?month=${month}${category ? `&category=${category}` : ""}`;
  const key = randomUUID();
  return (
    <>
      <div className="head"><h1>Expenses, {monthName(month)}{chosen && `: ${chosen.name}`}</h1><div className="actions">{edit && <Link className="button secondary no-print" href="/expenses/categories">Categories</Link>}<PrintButton label="Print list" /></div></div>
      {edit && <section className="panel no-print"><h2>Add an expense <span className="urdu" lang="ur" dir="rtl">خرچہ درج کریں</span></h2>
        {/* The hidden key changes by itself after each save, so the next expense is a new one. */}
        <ActionForm action={addExpense} submit="Save expense" resetOnOk><input type="hidden" name="request_key" value={key} /><ExpenseFields categories={categories} /></ActionForm>
        <p className="muted">Teacher salaries are not written here. They are under Teachers, Salaries.</p></section>}
      <form className="filter no-print" key={`${month}-${chosen?.id}`}><input type="month" name="month" defaultValue={month} aria-label="Month" required />
        <select name="category" defaultValue={chosen?.id ?? ""} aria-label="Category"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><button className="button">Show</button></form>
      <dl className="figures">
        <div><dt>{chosen ? chosen.name : "Total"} in {monthName(month)}</dt><dd>{rs(sum(shown))}</dd></div>
        {month === date.slice(0, 7) && <div><dt>Today</dt><dd>{rs(sum(shown.filter((e) => e.spent_on === date)))}</dd></div>}
      </dl>
      {!chosen && byCategory.length > 0 && <section className="panel scroll"><h2>By category</h2>
        <table className="tight"><thead><tr><th>Category</th><th className="num">Entries</th><th className="num">Amount</th></tr></thead><tbody>
          {byCategory.map((c) => <tr key={c.id}><td><Link href={link(c.id)}>{c.name}</Link></td><td className="num">{c.entries}</td><td className="num">{rs(c.total)}</td></tr>)}
          <tr className="total"><td>Total</td><td className="num">{byCategory.reduce((n, c) => n + c.entries, 0)}</td><td className="num">{rs(sum(all))}</td></tr>
        </tbody></table></section>}
      {chosen && <p className="no-print"><Link href={link()}>Show all categories</Link></p>}
      {days.length === 0 && <p className="panel muted">No expenses written for {monthName(month)}{chosen && ` under ${chosen.name}`}.</p>}
      {days.map(([day, list]) => (
        <section className="panel scroll" key={day}><h2>{showDate(day)} <span className="muted">{rs(sum(list))}, {count(list.filter((e) => !e.cancelled).length, "entry", "entries")}</span></h2>
          <table className="cards"><thead><tr><th>For</th><th>Category</th><th>Shop or person</th><th>Paid by</th><th>Written by</th><th className="num">Amount</th>{edit && <th className="no-print" />}</tr></thead><tbody>
            {list.map((e) => <tr key={e.id} className={e.cancelled ? "off" : undefined}><td data-label="For">{e.title}</td><td data-label="Category">{e.category}</td>
              <td data-label="Shop or person">{[e.paid_to, e.bill_no && `Bill ${e.bill_no}`].filter(Boolean).join(", ")}</td><td data-label="Paid by">{e.method}</td>
              <td data-label="Written by" className="act"><span>{e.added_by}{e.changed_by && <small className="muted"> ({e.cancelled ? "cancelled" : "changed"} by {e.changed_by}{e.cancelled && `: ${e.cancel_reason}`})</small>}</span></td>
              <td data-label="Amount" className="num">{rs(e.amount)}</td>
              {edit && <td className="act no-print">{!e.cancelled && <details><summary>Change</summary>
                <ActionForm action={saveExpense.bind(null, e.id)} submit="Save changes"><ExpenseFields categories={categories} expense={e} /></ActionForm>
                <h3>Entered by mistake?</h3>
                <ActionForm action={cancelExpense.bind(null, e.id)} submit="Cancel this expense" confirm={`Cancel ${rs(e.amount)} for ${e.title}? It stays in the list with a line through it and is not counted.`}><Field label="Reason" required><input name="reason" required maxLength={200} /></Field></ActionForm>
              </details>}</td>}</tr>)}
          </tbody></table></section>
      ))}
    </>
  );
}
