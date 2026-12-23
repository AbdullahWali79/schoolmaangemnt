import { randomUUID } from "node:crypto";
import Link from "next/link";
import { addMonthlyFees, receivePayment } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { DuesPhone } from "@/components/dues-phone";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { familyNo, receiptNo, rs, showDate, today } from "@/lib/format";

export default async function Fees() {
  const edit = canEdit(await requireAccess("fees"), "fees");
  const [due, receipts, unset] = await Promise.all([
    rows(`SELECT f.id, f.father_name, f.father_phone, f.whatsapp, b.billed - b.paid AS balance,
            (SELECT string_agg(s.name, ', ' ORDER BY s.id) FROM students s WHERE s.family_id = f.id AND s.status = 'active') AS children
          FROM families f JOIN family_balances b ON b.family_id = f.id WHERE b.billed > b.paid ORDER BY balance DESC`),
    rows(`SELECT p.id, p.amount, p.method, p.paid_on, f.father_name FROM payments p JOIN families f ON f.id = p.family_id
          WHERE p.cancelled_at IS NULL ORDER BY p.id DESC LIMIT 15`),
    rows("SELECT name FROM classes WHERE monthly_fee = 0 ORDER BY sort_order"),
  ]);
  return (
    <>
      <div className="head"><h1>Fees</h1><Link className="button" href="/fees/slips">Print fee slips</Link></div>
      {edit && <section className="panel"><h2>Add monthly fee to all students</h2>
        {unset.length > 0 && <p className="error">No monthly fee set for {unset.map((c) => c.name).join(", ")}. <Link href="/settings">Set class fees</Link></p>}
        <ActionForm action={addMonthlyFees} submit="Add this month's fee"><div className="grid"><Field label="Month" required><input type="month" name="month" required defaultValue={today().slice(0, 7)} /></Field></div>
          <p className="muted">Yearly charge installments for the month are added too. Safe to press again. Students who already have this month&apos;s fee are skipped.</p></ActionForm></section>}
      <section className="panel scroll"><h2>Families with dues <span className="muted">{due.length} families, {rs(due.reduce((n, f) => n + f.balance, 0))}</span></h2>
        <p className="muted">Click a number to open WhatsApp with the dues message ready. Then press send.{edit && " When a parent pays, use Receive to take all or part of the dues."}</p>
        <table className="cards"><thead><tr><th>Family</th><th>Father</th><th>Children</th><th>WhatsApp</th><th className="num">Due</th>{edit && <th>Payment</th>}</tr></thead><tbody>
          {due.map((f) => <tr key={f.id}><td data-label="Family"><Link href={`/families/${f.id}`}>{familyNo(f.id)}</Link></td><td data-label="Father">{f.father_name}</td><td data-label="Children">{f.children}</td><td data-label="WhatsApp"><DuesPhone family={f} childNames={f.children} due={f.balance} /></td><td data-label="Due" className="num">{rs(f.balance)}</td>
            {edit && <td data-label="Payment"><details><summary>Receive</summary><ReceiveForm family={f} /></details></td>}</tr>)}
        </tbody></table></section>
      <section className="panel scroll"><h2>Latest receipts</h2><table className="cards"><thead><tr><th>Receipt</th><th>Date</th><th>Father</th><th>Paid by</th><th className="num">Amount</th></tr></thead><tbody>{receipts.map((p) => <tr key={p.id}><td data-label="Receipt"><Link href={`/receipts/${p.id}`}>{receiptNo(p.id)}</Link></td><td data-label="Date">{showDate(p.paid_on)}</td><td data-label="Father">{p.father_name}</td><td data-label="Paid by">{p.method}</td><td data-label="Amount" className="num">{rs(p.amount)}</td></tr>)}</tbody></table></section>
    </>
  );
}

function ReceiveForm({ family }: { family: { id: number; balance: number } }) {
  const key = randomUUID();
  return (
    <ActionForm key={key} action={receivePayment.bind(null, family.id)} submit="Save and open receipt">
      <input type="hidden" name="request_key" value={key} /><input type="hidden" name="paid_on" value={today()} /><input type="hidden" name="note" value="" />
      <div className="grid">
        <Field label="Amount (Rs)" required><input type="number" name="amount" min={1} step={1} required defaultValue={family.balance} /></Field>
        <Field label="Paid by"><select name="method"><option>Cash</option><option>Bank</option><option>JazzCash</option><option>Easypaisa</option></select></Field>
      </div>
    </ActionForm>
  );
}
