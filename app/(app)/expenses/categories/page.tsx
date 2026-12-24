import Link from "next/link";
import { addCategory, deleteCategory, saveCategory } from "@/app/expense-actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { requireEdit } from "@/lib/auth";
import { rows } from "@/lib/db";
import { count } from "@/lib/format";

function CategoryFields({ category }: { category?: { name: string; urdu: string | null } }) {
  return (
    <>
      <Field label="Name" required><input name="name" required maxLength={60} defaultValue={category?.name} /></Field>
      <Field label="Name in Urdu"><input name="urdu" lang="ur" dir="rtl" maxLength={60} defaultValue={category?.urdu ?? ""} /></Field>
    </>
  );
}

export default async function Categories() {
  await requireEdit("expenses");
  const categories = await rows<{ id: number; name: string; urdu: string | null; used: number }>(
    `SELECT c.id, c.name, c.urdu, (SELECT count(*) FROM expenses WHERE category_id = c.id) AS used
     FROM expense_categories c ORDER BY c.name = 'Other', c.id`);
  return (
    <>
      <p><Link href="/expenses">Expenses</Link></p>
      <div className="head"><h1>Expense categories</h1></div>
      <section className="panel"><h2>Add a category</h2><ActionForm className="month-form" action={addCategory} submit="Add category" resetOnOk><CategoryFields /></ActionForm></section>
      {categories.map((c) => (
        <details className="panel class-row" key={c.id}>
          <summary>{c.name} {c.urdu && <span className="urdu" lang="ur" dir="rtl">{c.urdu}</span>} <span className="muted">{c.used ? count(c.used, "entry", "entries") : "Not used yet"}</span></summary>
          <ActionForm className="month-form" action={saveCategory.bind(null, c.id)} submit="Save name"><CategoryFields category={c} /></ActionForm>
          {c.used === 0 && <ActionForm quiet action={deleteCategory.bind(null, c.id)} submit="Delete category" confirm={`Delete ${c.name}?`} />}
        </details>
      ))}
    </>
  );
}
