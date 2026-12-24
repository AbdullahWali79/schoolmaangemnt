import { notFound } from "next/navigation";
import { PrintButton } from "@/components/action-form";
import { requireAccess } from "@/lib/auth";
import { familyLedger, toId } from "@/lib/family";
import { CITY, familyNo, rs, SCHOOL, showDate, today } from "@/lib/format";

export default async function Voucher({ params }: { params: Promise<{ id: string }> }) {
  await requireAccess("fees");
  const data = await familyLedger(toId((await params).id));
  if (!data) notFound();
  const { family: f, due, advance } = data;
  const unpaid = data.lines.filter((l) => l.remaining > 0);
  const groups = Map.groupBy(unpaid, (l) => l.student_id);
  return (
    <>
      <div className="head no-print"><h1>Fee voucher</h1><PrintButton /></div>
      {["School copy", "Parent copy"].map((copy) => (
        <article className="sheet" key={copy}>
          <header><div><h1>{SCHOOL}</h1><p>{CITY}</p></div><div><strong>Fee voucher</strong><p>{copy}</p></div></header>
          <p>{familyNo(f.id)} · Father: <strong>{f.father_name}</strong> · {f.whatsapp ?? f.father_phone}</p><p>Date: {showDate(today())}</p>
          <table><thead><tr><th>Child</th><th>Charge</th><th>Due date</th><th className="num">Unpaid</th></tr></thead><tbody>
            {[...groups.values()].flatMap((items) => items.map((l, i) => <tr key={l.id}><td>{i === 0 && <><strong>{l.student_name}</strong><br />{l.class_name}</>}</td><td>{l.title}</td><td>{showDate(l.due_date)}</td><td className="num">{rs(l.remaining)}</td></tr>))}
            <tr className="total"><td colSpan={3}>Total for {groups.size} {groups.size === 1 ? "child" : "children"}</td><td className="num">{rs(due)}</td></tr>
          </tbody></table>
          {advance > 0 && <p>Advance with school: {rs(advance)}</p>}
          <div className="signs"><span>Parent</span><span>Received by</span></div>
        </article>
      ))}
    </>
  );
}
