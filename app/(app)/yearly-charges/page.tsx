import { addYearlyCharge, applyYearlyCharges, removeYearlyCharge, saveYearlyCharge } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { InstallmentFields } from "@/components/installment-fields";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { rs, sessionOf, showDate, today } from "@/lib/format";
import { session as sessionSchema } from "@/lib/schemas";

export default async function Yearly({ searchParams }: { searchParams: Promise<{ session?: string | string[] }> }) {
  const edit = canEdit(await requireAccess("fees"), "fees");
  const now = sessionOf(today());
  const asked = sessionSchema.safeParse((await searchParams).session);
  const session = asked.success ? asked.data : now;
  const year = Number(now.slice(0, 4));
  const options = [year - 1, year, year + 1].map((y) => sessionOf(`${y}-04-01`));
  if (!options.includes(session)) options.unshift(session);
  const [classes, charges] = await Promise.all([
    rows("SELECT id, name FROM classes ORDER BY sort_order"),
    rows(`SELECT y.*, c.name AS class_name, count(p.id) AS billed FROM yearly_charges y JOIN classes c ON c.id = y.class_id
          LEFT JOIN yearly_plans p ON p.yearly_charge_id = y.id WHERE y.session = $1 GROUP BY y.id, c.id ORDER BY y.title, c.sort_order`, [session]),
  ]);
  return (
    <>
      <div className="head"><h1>Yearly charges {session}</h1><form className="actions"><select name="session" defaultValue={session} aria-label="Session" style={{ width: "auto" }}>{options.map((o) => <option key={o}>{o}</option>)}</select><button className="button secondary">Show session</button></form></div>
      {edit && <section className="panel"><h2>Set a yearly charge</h2>
        <ActionForm key={session} action={addYearlyCharge} submit="Save charge" resetOnOk><input type="hidden" name="session" value={session} />
          <div className="grid"><Field label="Name" required><input name="title" required maxLength={80} placeholder="Annual fund, paper fund" /></Field><InstallmentFields label="Total per student (Rs)" months={3} date={today()} /></div>
          <div className="checks">{classes.map((c) => <label key={c.id}><input type="checkbox" name="class_id" value={c.id} defaultChecked /> {c.name}</label>)}</div>
          <p className="muted">If classes pay different amounts, save the charge once for each amount.</p></ActionForm></section>}
      <section className="panel scroll"><h2>Charges for {session}</h2>{charges.length === 0 ? <p className="muted">None set yet.</p> : <>
        <table className="cards"><thead><tr><th>Charge</th><th>Class</th><th>First due</th><th className="num">Total</th><th>Paid over</th><th className="num">Students</th>{edit && <th />}</tr></thead><tbody>
          {charges.map((y) => <tr key={y.id}><td data-label="Charge">{y.title}</td><td data-label="Class">{y.class_name}</td><td data-label="First due">{showDate(y.due_date)}</td><td data-label="Total" className="num">{rs(y.amount)}</td><td data-label="Paid over">{y.installments === 1 ? "At once" : `${y.installments} months`}</td><td data-label="Students" className="num">{y.billed}</td>{edit && <td data-label="" className="act">
              <details><summary>Change</summary><ActionForm key={`${y.amount}-${y.installments}-${y.due_date}`} action={saveYearlyCharge.bind(null, y.id)} submit="Save change" confirm="Students already billed will be updated too, except those you changed one by one. Continue?">
                <div className="grid"><InstallmentFields label="Total per student (Rs)" amount={y.amount} months={y.installments} date={y.due_date} /></div>
                <div className="checks"><label><input type="checkbox" name="all" value="yes" /> Same for all classes of {y.title}</label></div></ActionForm></details>
              {y.billed === 0 && <ActionForm className="inline" quiet submit="Remove" confirm={`Remove ${y.title} for ${y.class_name}?`} action={removeYearlyCharge.bind(null, y.id)} />}</td>}</tr>)}
        </tbody></table>
        {edit && <ActionForm action={applyYearlyCharges} submit="Add to student accounts" confirm={`Add the ${session} yearly charges to all active students?`}><input type="hidden" name="session" value={session} /></ActionForm>}</>}</section>
    </>
  );
}
