import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelPayment } from "@/app/actions";
import { ActionForm, PrintButton } from "@/components/action-form";
import { Field } from "@/components/fields";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { one, rows } from "@/lib/db";
import { toId } from "@/lib/family";
import { CITY, familyNo, receiptNo, rs, SCHOOL, showDate } from "@/lib/format";

export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("fees");
  const p = await one(`SELECT p.*, f.father_name, COALESCE(f.whatsapp, f.father_phone) AS phone, u.name AS receiver, b.billed - b.paid AS balance
    FROM payments p JOIN families f ON f.id = p.family_id JOIN users u ON u.id = p.received_by JOIN family_balances b ON b.family_id = f.id WHERE p.id = $1`, [toId((await params).id)]);
  if (!p) notFound();
  const children = await rows("SELECT s.name, c.name AS class_name FROM students s JOIN classes c ON c.id = s.class_id WHERE s.family_id = $1 AND s.status = 'active' ORDER BY c.sort_order DESC", [p.family_id]);
  return (
    <>
      <div className="head no-print"><h1>Receipt {receiptNo(p.id)}</h1><div className="actions"><PrintButton /><Link className="button secondary" href={`/families/${p.family_id}`}>Back to family</Link></div></div>
      <article className="sheet">
        <header><div><h1>{SCHOOL}</h1><p>{CITY}</p></div><div><strong>Fee receipt</strong><p>{receiptNo(p.id)}</p><p>{showDate(p.paid_on)}</p></div></header>
        {p.cancelled_at && <p className="stamp">Cancelled: {p.cancel_reason}</p>}
        <table><tbody><tr><td>Family</td><td>{familyNo(p.family_id)} · {p.father_name} · {p.phone}</td></tr><tr><td>Children</td><td>{children.map((c) => `${c.name} (${c.class_name})`).join(", ")}</td></tr>
          <tr><td>Paid by</td><td>{p.method}{p.note && ` · ${p.note}`}</td></tr><tr className="total"><td>Amount received</td><td>{rs(p.amount)}</td></tr>
          <tr><td>{p.balance < 0 ? "Advance as of today" : "Still due as of today"}</td><td>{rs(Math.abs(p.balance))}</td></tr></tbody></table>
        <div className="signs"><span>Parent</span><span>{p.receiver}</span></div>
      </article>
      {canEdit(user, "fees") && !p.cancelled_at && <details className="no-print"><summary>Entered by mistake?</summary><ActionForm className="panel" action={cancelPayment.bind(null, p.id)} submit="Cancel this receipt" confirm={`Cancel receipt ${receiptNo(p.id)}? The amount becomes due again.`}><Field label="Reason" required><input name="reason" required maxLength={200} /></Field></ActionForm></details>}
    </>
  );
}
