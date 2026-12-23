import Link from "next/link";
import { addMonthlyFees } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { requireAdmin } from "@/lib/auth";
import { rows } from "@/lib/db";
import { familyNo, receiptNo, rs, showDate, today } from "@/lib/format";

export default async function Fees() {
  await requireAdmin();
  const [due, receipts, unset] = await Promise.all([
    rows(`SELECT f.id, f.father_name, f.father_phone, b.billed - b.paid AS balance,
            (SELECT string_agg(s.name, ', ' ORDER BY s.id) FROM students s WHERE s.family_id = f.id AND s.status = 'active') AS children
          FROM families f JOIN family_balances b ON b.family_id = f.id WHERE b.billed > b.paid ORDER BY balance DESC`),
    rows(`SELECT p.id, p.amount, p.method, p.paid_on, f.father_name FROM payments p JOIN families f ON f.id = p.family_id
          WHERE p.cancelled_at IS NULL ORDER BY p.id DESC LIMIT 15`),
    rows("SELECT name FROM classes WHERE monthly_fee = 0 ORDER BY sort_order"),
  ]);
  return (
    <>
      <div className="head"><h1>Fees</h1></div>
      <section className="panel"><h2>Add monthly fee to all students</h2>
        {unset.length > 0 && <p className="error">No monthly fee set for {unset.map((c) => c.name).join(", ")}. <Link href="/settings">Set class fees</Link></p>}
        <ActionForm action={addMonthlyFees} submit="Add this month's fee"><div className="grid"><Field label="Month" required><input type="month" name="month" required defaultValue={today().slice(0, 7)} /></Field></div>
          <p className="muted">Yearly charge installments for the month are added too. Safe to press again. Students who already have this month&apos;s fee are skipped.</p></ActionForm></section>
      <section className="panel scroll"><h2>Families with dues <span className="muted">{due.length} families, {rs(due.reduce((n, f) => n + f.balance, 0))}</span></h2>
        <table><thead><tr><th>Family</th><th>Father</th><th>Children</th><th>Mobile</th><th className="num">Due</th></tr></thead><tbody>
          {due.map((f) => <tr key={f.id}><td><Link href={`/families/${f.id}`}>{familyNo(f.id)}</Link></td><td>{f.father_name}</td><td>{f.children}</td><td>{f.father_phone}</td><td className="num">{rs(f.balance)}</td></tr>)}
        </tbody></table></section>
      <section className="panel scroll"><h2>Latest receipts</h2><table><tbody>{receipts.map((p) => <tr key={p.id}><td><Link href={`/receipts/${p.id}`}>{receiptNo(p.id)}</Link></td><td>{showDate(p.paid_on)}</td><td>{p.father_name}</td><td>{p.method}</td><td className="num">{rs(p.amount)}</td></tr>)}</tbody></table></section>
    </>
  );
}
