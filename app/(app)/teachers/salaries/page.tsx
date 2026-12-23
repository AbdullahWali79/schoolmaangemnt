import Link from "next/link";
import { addSalaries } from "@/app/staff-actions";
import { ActionForm, PrintButton } from "@/components/action-form";
import { Field } from "@/components/fields";
import { PaySalaryForm } from "@/components/pay-form";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { monthName, rs, today } from "@/lib/format";
import { month as monthSchema } from "@/lib/schemas";

export default async function Salaries({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const edit = canEdit(await requireAccess("salaries"), "salaries");
  const asked = monthSchema.safeParse((await searchParams).month);
  const month = asked.success ? asked.data : today().slice(0, 7);
  const list = await rows(
    `SELECT t.id, t.name, s.base, s.bonus, s.deduction, s.net, b.earned - b.paid AS balance,
       (SELECT count(*) FROM teacher_attendance a WHERE a.teacher_id = t.id AND a.status = 'Absent' AND to_char(a.day, 'YYYY-MM') = $1) AS absent
     FROM teachers t JOIN teacher_balances b ON b.teacher_id = t.id LEFT JOIN salaries s ON s.teacher_id = t.id AND s.month = $1
     WHERE t.status = 'active' OR s.id IS NOT NULL OR b.earned <> b.paid ORDER BY t.name`, [month]);
  const sum = (f: (t: any) => number) => rs(list.reduce((n, t) => n + f(t), 0));
  return (
    <>
      <p className="no-print"><Link href="/teachers">Teachers</Link></p>
      <div className="head"><h1>Salaries, {monthName(month)}</h1><PrintButton label="Print list" /></div>
      <form className="filter no-print" key={month}><input type="month" name="month" defaultValue={month} aria-label="Month" required /><button className="button secondary">Show month</button></form>
      {edit && <section className="panel no-print"><ActionForm key={month} className="month-form" action={addSalaries} submit={`Add ${monthName(month)} salary for all`}><input type="hidden" name="month" value={month} /></ActionForm>
        <p className="muted">Safe to press again. Open a teacher to add a bonus or a deduction for absences.</p></section>}
      <section className="panel scroll"><table className="cards"><thead><tr><th>Teacher</th><th className="num">Absent</th><th className="num">Salary</th><th className="num">Bonus</th><th className="num">Deduction</th><th className="num">Net</th><th className="num">Due now</th>{edit && <th>Pay</th>}</tr></thead><tbody>
        {list.map((t) => <tr key={t.id}><td data-label="Teacher"><Link href={`/teachers/${t.id}`}>{t.name}</Link></td><td data-label="Absent" className="num">{t.absent}</td>
          {t.net === null ? <><td data-label="Salary" className="num">Not added</td><td className="num"></td><td className="num"></td><td className="num"></td></> : <><td data-label="Salary" className="num">{rs(t.base)}</td><td data-label="Bonus" className="num">{rs(t.bonus)}</td><td data-label="Deduction" className="num">{rs(t.deduction)}</td><td data-label="Net" className="num">{rs(t.net)}</td></>}
          <td data-label="Due now" className="num">{t.balance < 0 ? `${rs(-t.balance)} advance` : t.balance === 0 && t.net !== null ? "Paid" : rs(t.balance)}</td>
          {edit && <td data-label="Pay" className="no-print"><details><summary>Pay</summary><PaySalaryForm teacherId={t.id} due={t.balance} /></details></td>}</tr>)}
        <tr className="total"><td colSpan={5}>Total</td><td data-label="Net" className="num">{sum((t) => t.net ?? 0)}</td><td data-label="Due now" className="num">{sum((t) => Math.max(0, t.balance))}</td>{edit && <td></td>}</tr>
      </tbody></table></section>
    </>
  );
}
