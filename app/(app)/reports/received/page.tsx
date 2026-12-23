import Link from "next/link";
import { PrintButton } from "@/components/action-form";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { count, monthName, receiptNo, rs, showDate, today } from "@/lib/format";
import { month as monthSchema } from "@/lib/schemas";

export default async function Received({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  await requireAccess("fees");
  const asked = monthSchema.safeParse((await searchParams).month);
  const month = asked.success ? asked.data : today().slice(0, 7);
  const payments = await rows(
    `SELECT p.id, p.amount, p.method, p.paid_on, p.family_id, f.father_name, b.billed - b.paid AS balance,
       (SELECT string_agg(s.name || ' (' || c.name || ')', ', ' ORDER BY c.sort_order DESC) FROM students s JOIN classes c ON c.id = s.class_id WHERE s.family_id = f.id AND s.status = 'active') AS children
     FROM payments p JOIN families f ON f.id = p.family_id JOIN family_balances b ON b.family_id = f.id
     WHERE p.cancelled_at IS NULL AND to_char(p.paid_on, 'YYYY-MM') = $1 ORDER BY p.paid_on DESC, p.id DESC`, [month]);
  const byMethod = Map.groupBy(payments, (p) => p.method as string);
  const sum = (list: { amount: number }[]) => list.reduce((n, p) => n + p.amount, 0);
  return (
    <>
      <p className="no-print"><Link href="/">Dashboard</Link></p>
      <div className="head"><h1>Fees received, {monthName(month)}</h1><PrintButton label="Print list" /></div>
      <form className="filter no-print" key={month}><input type="month" name="month" defaultValue={month} aria-label="Month" required /><button className="button">Show</button></form>
      <section className="panel scroll">
        <p><strong>{rs(sum(payments))}</strong> from {count(new Set(payments.map((p) => p.family_id)).size, "family", "families")}{[...byMethod].map(([method, list]) => ` · ${method} ${rs(sum(list))}`)}</p>
        <table className="cards"><thead><tr><th>Receipt</th><th>Date</th><th>Father</th><th>Children</th><th>Paid by</th><th className="num">Received</th><th className="num">Still due now</th></tr></thead><tbody>
          {payments.map((p) => <tr key={p.id}><td data-label="Receipt"><Link href={`/receipts/${p.id}`}>{receiptNo(p.id)}</Link></td><td data-label="Date">{showDate(p.paid_on)}</td><td data-label="Father"><Link href={`/families/${p.family_id}`}>{p.father_name}</Link></td><td data-label="Children">{p.children}</td><td data-label="Paid by">{p.method}</td><td data-label="Received" className="num">{rs(p.amount)}</td><td data-label="Still due now" className="num">{p.balance > 0 ? rs(p.balance) : "Cleared"}</td></tr>)}
        </tbody></table></section>
    </>
  );
}
