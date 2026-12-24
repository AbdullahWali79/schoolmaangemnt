import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelSalaryPayment } from "@/app/staff-actions";
import { ActionForm, PrintButton } from "@/components/action-form";
import { Field } from "@/components/fields";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { one } from "@/lib/db";
import { toId } from "@/lib/family";
import { CITY, rs, SCHOOL, showDate, slipNo } from "@/lib/format";

export default async function Slip({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("salaries");
  const p = await one(`SELECT p.*, t.name, t.cnic, t.designation, u.name AS payer, b.earned - b.paid AS balance FROM salary_payments p
    JOIN teachers t ON t.id = p.teacher_id JOIN users u ON u.id = p.paid_by JOIN teacher_balances b ON b.teacher_id = t.id WHERE p.id = $1`, [toId((await params).id)]);
  if (!p) notFound();
  return (
    <>
      <div className="head no-print"><h1>Salary slip {slipNo(p.id)}</h1><div className="actions"><PrintButton /><Link className="button secondary" href={`/teachers/${p.teacher_id}`}>Back to teacher</Link></div></div>
      <article className="sheet"><header><div><h1>{SCHOOL}</h1><p>{CITY}</p></div><div><strong>Salary slip</strong><p>{slipNo(p.id)}</p><p>{showDate(p.paid_on)}</p></div></header>
        {p.cancelled_at && <p className="stamp">Cancelled: {p.cancel_reason}</p>}
        <table><tbody><tr><td>Teacher</td><td>{p.name} {p.designation && `(${p.designation})`}</td></tr>{p.cnic && <tr><td>CNIC or B-Form</td><td>{p.cnic}</td></tr>}<tr><td>Paid by</td><td>{p.method}{p.note && ` · ${p.note}`}</td></tr>
          <tr className="total"><td>Amount paid</td><td>{rs(p.amount)}</td></tr><tr><td>{p.balance < 0 ? "Advance as of today" : "Still due as of today"}</td><td>{rs(Math.abs(p.balance))}</td></tr></tbody></table>
        <div className="signs"><span>Teacher</span><span>{p.payer}</span></div></article>
      {canEdit(user, "salaries") && !p.cancelled_at && <details className="no-print"><summary>Entered by mistake?</summary><ActionForm className="panel" action={cancelSalaryPayment.bind(null, p.id)} submit="Cancel this payment" confirm={`Cancel ${slipNo(p.id)}? The amount becomes due again.`}><Field label="Reason" required><input name="reason" required maxLength={200} /></Field></ActionForm></details>}
    </>
  );
}
