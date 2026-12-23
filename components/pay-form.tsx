import { randomUUID } from "node:crypto";
import { paySalary } from "@/app/staff-actions";
import { today } from "@/lib/format";
import { ActionForm } from "./action-form";
import { Field } from "./fields";

export function PaySalaryForm({ teacherId, due }: { teacherId: number; due: number }) {
  const key = randomUUID();
  return (
    <ActionForm key={key} action={paySalary.bind(null, teacherId)} submit="Save and open slip">
      <input type="hidden" name="request_key" value={key} />
      <div className="grid">
        <Field label="Amount (Rs)" required><input type="number" name="amount" min={1} step={1} required defaultValue={due > 0 ? due : ""} /></Field>
        <Field label="Paid by"><select name="method"><option>Cash</option><option>Bank</option><option>JazzCash</option><option>Easypaisa</option></select></Field>
        <Field label="Date" required><input type="date" name="paid_on" required max={today()} defaultValue={today()} /></Field>
        <Field label="Note"><input name="note" maxLength={200} placeholder="Salary, advance" /></Field>
      </div>
    </ActionForm>
  );
}
