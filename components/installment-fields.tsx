"use client";

import { useState } from "react";
import { rs } from "@/lib/format";
import { Field } from "./fields";

/** Total, months and first date of a yearly charge, with what parents will pay each month. */
export function InstallmentFields({ amount, months = 1, date, label }: { amount?: number; months?: number; date: string; label: string }) {
  const [total, setTotal] = useState(amount ? String(amount) : "");
  const [count, setCount] = useState(String(months));
  const t = Number(total), n = Number(count);
  const each = Math.floor(t / n), first = each + (t % n);
  return (
    <>
      <Field label={label} required><input type="number" name="amount" min={1} step={1} required value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
      <Field label="Spread over" required>
        <select name="installments" value={count} onChange={(e) => setCount(e.target.value)}>
          {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{i === 0 ? "1 month (all at once)" : `${i + 1} months`}</option>)}
        </select>
      </Field>
      <Field label="First due date" required><input type="date" name="due_date" required defaultValue={date} /></Field>
      {Number.isInteger(t) && t >= n && <p className="wide">Parents pay {n === 1 ? <strong>{rs(t)} at once</strong> : first === each ? <><strong>{rs(each)}</strong> a month for {n} months</> : <><strong>{rs(first)}</strong> in the first month, then <strong>{rs(each)}</strong> a month</>}.</p>}
    </>
  );
}
