import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addOtherCharge, deleteCharge, receivePayment, regenerateMonth, savePlan, setWaived } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { InstallmentFields } from "@/components/installment-fields";
import { DuesPhone } from "@/components/dues-phone";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { familyLedger, toId } from "@/lib/family";
import { familyNo, receiptNo, rs, showDate, today } from "@/lib/format";

export default async function Family({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("students", "fees");
  const data = await familyLedger(toId((await params).id));
  if (!data) notFound();
  const { family: f, children, lines, payments, plans, due, advance } = data;
  const fees = can(user, "fees"), records = canEdit(user, "students"), change = canEdit(user, "fees");
  // A fresh key after each payment or charge; remounting the forms with it also clears them.
  const payKey = randomUUID(), chargeKey = randomUUID();
  const childDue = (id: number) => lines.filter((l) => l.student_id === id).reduce((sum, l) => sum + l.remaining, 0);
  const active = children.filter((c) => c.status === "active");
  const monthly = active.reduce((sum, c) => sum + Math.max(0, c.monthly_fee - c.monthly_concession), 0);
  return (
    <>
      <div className="head"><div><h1>{f.father_name}&apos;s family</h1><p className="muted">{familyNo(f.id)} · {f.father_cnic} · <DuesPhone family={f} childNames={active.map((c) => c.name).join(", ") || null} due={fees ? due : 0} /></p><p>{f.address}</p></div>
        <div className="actions">{fees && <><Link className="button" href={`/families/${f.id}/voucher`}>Fee voucher</Link><Link className="button secondary" href={`/fees/slips?family=${f.id}`}>Slip for WhatsApp</Link></>}{records && <><Link className="button secondary" href={`/admissions/new?family=${f.id}`}>Admit another child</Link><Link className="button secondary" href={`/families/${f.id}/edit`}>Edit</Link></>}</div></div>
      {fees && <dl className="figures"><div><dt>Total due</dt><dd>{rs(due)}</dd></div><div><dt>Advance</dt><dd>{rs(advance)}</dd></div><div><dt>Monthly fee, all children</dt><dd>{rs(monthly)}</dd></div></dl>}
      <section className="panel scroll"><h2>Children</h2><table className="cards"><thead><tr><th>Name</th><th>Class</th>{fees && <><th className="num">Monthly fee</th><th className="num">Concession</th><th className="num">Due</th></>}</tr></thead><tbody>
        {children.map((c) => <tr key={c.id}><td data-label="Name"><Link href={`/students/${c.id}`}>{c.name}</Link>{c.status === "left" && " (left)"}</td><td data-label="Class">{c.class_name}</td>{fees && <><td data-label="Monthly fee" className="num">{rs(c.monthly_fee)}</td><td data-label="Concession" className="num">{rs(c.monthly_concession)}</td><td data-label="Due" className="num">{rs(childDue(c.id))}</td></>}</tr>)}
      </tbody></table></section>
      {fees && <>{change && <div className="two">
        <section className="panel"><h2>Receive payment</h2>
          <ActionForm key={payKey} action={receivePayment.bind(null, f.id)} submit="Save and open receipt">
            <input type="hidden" name="request_key" value={payKey} />
            <div className="grid"><Field label="Amount (Rs)" required><input type="number" name="amount" min={1} step={1} required defaultValue={due || ""} /></Field>
              <Field label="Paid by"><select name="method"><option>Cash</option><option>Bank</option><option>JazzCash</option><option>Easypaisa</option></select></Field>
              <Field label="Date" required><input type="date" name="paid_on" required max={today()} defaultValue={today()} /></Field><Field label="Note"><input name="note" maxLength={200} /></Field></div>
            <p className="muted">One payment covers all children. The oldest dues are cleared first and anything extra is kept as advance.</p>
          </ActionForm></section>
        <section className="panel"><h2>Add another charge</h2>
          <ActionForm key={chargeKey} action={addOtherCharge.bind(null, f.id)} submit="Add charge">
            <input type="hidden" name="request_key" value={chargeKey} />
            <div className="grid"><Field label="Child" required><select name="student_id" required>{children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Amount (Rs)" required><input type="number" name="amount" min={1} step={1} required /></Field><Field label="For" required wide><input name="title" required maxLength={100} placeholder="Old dues, books, uniform, fine" /></Field></div>
          </ActionForm></section>
      </div>}
      {plans.length > 0 && <section className="panel scroll"><h2>Yearly charges</h2>
        <table className="cards"><thead><tr><th>Child</th><th>Charge</th><th className="num">Total</th><th>Paid over</th><th className="num">Still to be added</th>{change && <th />}</tr></thead><tbody>
          {plans.map((p) => <tr key={p.id}><td data-label="Child">{p.student_name}</td><td data-label="Charge">{p.title} {p.session}</td><td data-label="Total" className="num">{rs(p.total)}{p.total !== p.class_amount && <p className="muted">class: {rs(p.class_amount)}</p>}</td>
            <td data-label="Paid over">{p.installments === 1 ? "At once" : `${p.installments} months from ${showDate(p.start_date)}`}</td><td data-label="Still to be added" className="num">{rs(p.total - p.billed)}</td>
            {change && <td data-label="" className="act"><details><summary>Change</summary><ActionForm key={`${p.total}-${p.installments}-${p.start_date}`} action={savePlan.bind(null, p.id)} submit="Save for this child" confirm="Change this yearly charge? Its installments are made again, and any no longer needed are deleted.">
              <div className="grid"><InstallmentFields label="Total (Rs)" amount={p.total} months={p.installments} date={p.start_date} /></div></ActionForm></details></td>}</tr>)}
        </tbody></table><p className="muted">Each installment is added together with that month&apos;s fee.{change && " A change here is for this child only."}</p></section>}
      <section className="panel scroll"><h2>Fees and charges</h2>
        {change && <ActionForm className="month-form" action={regenerateMonth.bind(null, f.id)} submit="Generate monthly fee" confirm="Make this month's fee again for all children of this family? If it is already there, the old one is deleted and replaced using the current class fee and concession.">
          <Field label="Month"><input type="month" name="month" required defaultValue={today().slice(0, 7)} /></Field></ActionForm>}
        {lines.length === 0 ? <p className="muted">Nothing charged yet.</p> :
        <table className="cards"><thead><tr><th>Due date</th><th>Child</th><th>Charge</th><th className="num">Amount</th><th className="num">Unpaid</th>{change && <th>Change</th>}</tr></thead><tbody>
          {[...lines].reverse().map((l) => <tr key={l.id} className={l.waived ? "off" : ""}><td data-label="Due date">{showDate(l.due_date)}</td><td data-label="Child">{l.student_name}</td><td data-label="Charge">{l.title}{l.concession > 0 && <span className="muted"> ({rs(l.concession)} concession)</span>}</td><td data-label="Amount" className="num">{rs(l.amount)}</td><td data-label="Unpaid" className="num">{l.remaining ? rs(l.remaining) : l.waived ? "Waived" : "Paid"}</td>
            {change && <td data-label="Change" className="act"><ActionForm className="inline" quiet action={setWaived.bind(null, l.id)} submit={l.waived ? "Restore" : "Waive"} confirm={l.waived ? undefined : `Waive ${l.title} for ${l.student_name}?`}><input type="hidden" name="waive" value={l.waived ? "no" : "yes"} /></ActionForm>
              {l.kind !== "yearly" && <ActionForm className="inline" quiet action={deleteCharge.bind(null, l.id)} submit="Delete" confirm={`Delete ${l.title} (${rs(l.amount)}) for ${l.student_name}? This cannot be undone. Money already paid stays with the family.`} />}</td>}</tr>)}
        </tbody></table>}</section>
      <section className="panel scroll"><h2>Receipts</h2>{payments.length === 0 ? <p className="muted">No payments yet.</p> :
        <table className="cards"><thead><tr><th>Receipt</th><th>Date</th><th>Paid by</th><th>Note</th><th className="num">Amount</th></tr></thead><tbody>
          {payments.map((p) => <tr key={p.id}><td data-label="Receipt"><Link href={`/receipts/${p.id}`}>{receiptNo(p.id)}</Link></td><td data-label="Date">{showDate(p.paid_on)}</td><td data-label="Paid by">{p.method}</td><td data-label="Note">{p.cancelled_at ? `Cancelled: ${p.cancel_reason}` : p.note}</td><td data-label="Amount" className="num">{p.cancelled_at ? <s>{rs(p.amount)}</s> : rs(p.amount)}</td></tr>)}
        </tbody></table>}</section></>}
    </>
  );
}
