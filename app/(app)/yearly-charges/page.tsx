import { addYearlyCharge, applyYearlyCharges, removeYearlyCharge } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { requireAdmin } from "@/lib/auth";
import { rows } from "@/lib/db";
import { rs, sessionOf, showDate, today } from "@/lib/format";
import { session as sessionSchema } from "@/lib/schemas";

export default async function Yearly({ searchParams }: { searchParams: Promise<{ session?: string | string[] }> }) {
  await requireAdmin();
  const now = sessionOf(today());
  const asked = sessionSchema.safeParse((await searchParams).session);
  const session = asked.success ? asked.data : now;
  const year = Number(now.slice(0, 4));
  const options = [year - 1, year, year + 1].map((y) => sessionOf(`${y}-04-01`));
  if (!options.includes(session)) options.unshift(session);
  const [classes, charges] = await Promise.all([
    rows("SELECT id, name FROM classes ORDER BY sort_order"),
    rows(`SELECT y.*, c.name AS class_name, count(ch.id) AS billed FROM yearly_charges y JOIN classes c ON c.id = y.class_id
          LEFT JOIN charges ch ON ch.yearly_charge_id = y.id WHERE y.session = $1 GROUP BY y.id, c.id ORDER BY y.title, c.sort_order`, [session]),
  ]);
  return (
    <>
      <div className="head"><h1>Yearly charges {session}</h1><form className="actions"><select name="session" defaultValue={session} aria-label="Session" style={{ width: "auto" }}>{options.map((o) => <option key={o}>{o}</option>)}</select><button className="button secondary">Show session</button></form></div>
      <section className="panel"><h2>Set a yearly charge</h2>
        <ActionForm key={session} action={addYearlyCharge} submit="Save charge" resetOnOk><input type="hidden" name="session" value={session} />
          <div className="grid"><Field label="Name" required><input name="title" required maxLength={80} placeholder="Annual fund, paper fund" /></Field><Field label="Amount per student (Rs)" required><input type="number" name="amount" min={1} step={1} required /></Field><Field label="Due date" required><input type="date" name="due_date" required defaultValue={today()} /></Field></div>
          <div className="checks">{classes.map((c) => <label key={c.id}><input type="checkbox" name="class_id" value={c.id} defaultChecked /> {c.name}</label>)}</div>
          <p className="muted">If classes pay different amounts, save the charge once for each amount.</p></ActionForm></section>
      <section className="panel scroll"><h2>Charges for {session}</h2>{charges.length === 0 ? <p className="muted">None set yet.</p> : <>
        <table><thead><tr><th>Charge</th><th>Class</th><th>Due date</th><th className="num">Amount</th><th className="num">Students billed</th><th /></tr></thead><tbody>
          {charges.map((y) => <tr key={y.id}><td>{y.title}</td><td>{y.class_name}</td><td>{showDate(y.due_date)}</td><td className="num">{rs(y.amount)}</td><td className="num">{y.billed}</td><td>{y.billed === 0 && <ActionForm className="inline" quiet submit="Remove" confirm={`Remove ${y.title} for ${y.class_name}?`} action={removeYearlyCharge.bind(null, y.id)} />}</td></tr>)}
        </tbody></table>
        <ActionForm action={applyYearlyCharges} submit="Add to student accounts" confirm={`Add the ${session} yearly charges to all active students?`}><input type="hidden" name="session" value={session} /></ActionForm></>}</section>
    </>
  );
}
