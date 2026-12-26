import Link from "next/link";
import { notFound } from "next/navigation";
import { assignClass, deleteSalary, deleteSalaryPayment, saveSalary, setTeacherStatus, unassignClass } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { ClassSection } from "@/components/class-section";
import { Field } from "@/components/fields";
import { PaySalaryForm } from "@/components/pay-form";
import { StaffCardPanel } from "@/components/staff-card";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { getClasses } from "@/lib/classes";
import { one, rows } from "@/lib/db";
import { toId } from "@/lib/family";
import { monthName, rs, showDate, slipNo } from "@/lib/format";
import { teacherClasses } from "@/lib/reports";
import { photoUrl, photoVersion } from "@/lib/photo";
import { whatsappUrl } from "@/lib/whatsapp";

export default async function Teacher({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("teachers", "salaries");
  const id = toId((await params).id);
  const [t, mine, classes, salaries, payments, attendance] = await Promise.all([
    one(`SELECT t.*, b.earned - b.paid AS balance, ${photoVersion("teacher", "t.id")} FROM teachers t JOIN teacher_balances b ON b.teacher_id = t.id WHERE t.id = $1`, [id]),
    teacherClasses(id), getClasses(),
    rows(`SELECT s.*, (SELECT count(*) FROM teacher_attendance a WHERE a.teacher_id = s.teacher_id AND a.status = 'Absent' AND to_char(a.day, 'YYYY-MM') = s.month) AS absent
          FROM salaries s WHERE s.teacher_id = $1 ORDER BY s.month DESC`, [id]),
    rows("SELECT * FROM salary_payments WHERE teacher_id = $1 ORDER BY paid_on DESC, id DESC", [id]),
    rows(`SELECT to_char(day, 'YYYY-MM') AS month, count(*) FILTER (WHERE status = 'Present') AS present, count(*) FILTER (WHERE status = 'Absent') AS absent,
            count(*) FILTER (WHERE status = 'Leave') AS leave, count(*) FILTER (WHERE status = 'Half day') AS half
          FROM teacher_attendance WHERE teacher_id = $1 GROUP BY 1 ORDER BY 1 DESC LIMIT 12`, [id]),
  ]);
  if (!t) notFound();
  const pay = can(user, "salaries"), staff = canEdit(user, "teachers"), changePay = canEdit(user, "salaries"), people = can(user, "students", "fees");
  const left = t.status === "left";
  const facts = [["CNIC or B-Form", t.cnic], ["Father or husband", t.father_name], ["Qualification", t.qualification], ["Joined", showDate(t.joining_date)], ["Left on", showDate(t.left_on)], ["Address", t.address]];
  const students = (c: any) => `/admissions?class=${c.class_id}${c.section ? `&section=${encodeURIComponent(c.section)}` : ""}`;
  const card = { id: t.id, name: t.name, designation: t.designation, father_name: t.father_name, qualification: t.qualification, joining_date: t.joining_date, photo: photoUrl("teacher", t.id, t.photo),
    classes: [...new Set(mine.map((c) => [c.class_name, c.section].filter(Boolean).join(" ")))].join(", ") || null };
  return (
    <>
      <div className="head"><div className="person">{t.photo && <img className="face" src={photoUrl("teacher", t.id, t.photo)} alt={`Picture of ${t.name}`} />}<div><h1>{t.name}</h1><p className="muted">{[t.designation, left && "Left school"].filter(Boolean).join(" · ")} {t.phone && <a href={whatsappUrl(t.phone, "") ?? `tel:${t.phone}`} target="_blank" rel="noreferrer">{t.phone}</a>}</p></div></div>
        <div className="actions">{staff && <Link className="button secondary" href={`/teachers/${t.id}/edit`}>Edit</Link>}{can(user, "teachers") && <Link className="button secondary" href="/teachers/attendance">Attendance</Link>}</div></div>
      <dl className="figures">{pay && <><div><dt>Monthly salary</dt><dd>{rs(t.monthly_salary)}</dd></div><div><dt>{t.balance < 0 ? "Advance taken" : "Salary due"}</dt><dd>{rs(Math.abs(t.balance))}</dd></div></>}<div><dt>Classes</dt><dd>{new Set(mine.map((c) => c.class_id)).size}</dd></div></dl>
      {!left && <section className="panel"><h2>ID card {!t.photo && staff && <Link href={`/teachers/${t.id}/edit`}>Add a picture for the card</Link>}</h2><StaffCardPanel person={card} /></section>}
      <section className="panel scroll"><h2>Classes</h2>{mine.length === 0 ? <p className="muted">No class assigned yet.</p> :
        <table className="cards"><thead><tr><th>Class</th><th>Subject</th><th>Role</th><th className="num">Students</th>{staff && <th>Change</th>}</tr></thead><tbody>
          {mine.map((c) => <tr key={c.id}><td data-label="Class">{c.class_name} {c.section}</td><td data-label="Subject">{c.subject ?? "All"}</td><td data-label="Role">{c.incharge ? "Incharge" : "Teacher"}</td><td data-label="Students" className="num">{people ? <Link href={students(c)}>{c.students}</Link> : c.students}</td>
            {staff && <td data-label="Change" className="act"><ActionForm className="inline" quiet submit="Remove" confirm={`Remove ${c.class_name} ${c.section ?? ""} from ${t.name}?`} action={unassignClass.bind(null, c.id)} /></td>}</tr>)}
        </tbody></table>}
        {staff && !left && <details><summary>Assign a class</summary><ActionForm key={mine.length} action={assignClass.bind(null, t.id)} submit="Assign class"><div className="grid">
          <ClassSection classes={classes} classInput={{ name: "class_id" }} sectionInput={{ name: "section" }} wholeClass="Whole class" />
          <Field label="Subject" urdu="مضمون"><input name="subject" maxLength={60} placeholder="Leave empty for all subjects" /></Field></div>
          <div className="checks"><label><input type="checkbox" name="incharge" value="yes" /> Class incharge</label></div></ActionForm></details>}</section>
      {pay && <>{changePay && <section className="panel"><h2>Pay salary or advance</h2><PaySalaryForm teacherId={t.id} due={t.balance} /></section>}
      <section className="panel scroll"><h2>Salary by month</h2>{salaries.length === 0 ? <p className="muted">None yet. {changePay && <Link href="/teachers/salaries">Add this month&apos;s salary</Link>}</p> :
        <table className="cards"><thead><tr><th>Month</th><th className="num">Absent</th><th className="num">Salary</th><th className="num">Bonus</th><th className="num">Deduction</th><th className="num">Net</th><th>Note</th>{changePay && <th>Change</th>}</tr></thead><tbody>
          {salaries.map((s) => <tr key={s.id}><td data-label="Month">{monthName(s.month)}</td><td data-label="Absent" className="num">{s.absent}</td><td data-label="Salary" className="num">{rs(s.base)}</td><td data-label="Bonus" className="num">{rs(s.bonus)}</td><td data-label="Deduction" className="num">{rs(s.deduction)}</td><td data-label="Net" className="num">{rs(s.net)}</td><td data-label="Note">{s.note}</td>
            {changePay && <td data-label="Change" className="act"><details><summary>Change</summary><ActionForm key={`${s.base}-${s.bonus}-${s.deduction}`} action={saveSalary.bind(null, s.id)} submit="Save salary"><div className="grid">
              <Field label="Salary (Rs)" required><input type="number" name="base" min={0} step={1} required defaultValue={s.base} /></Field><Field label="Bonus (Rs)" required><input type="number" name="bonus" min={0} step={1} required defaultValue={s.bonus} /></Field>
              <Field label="Deduction (Rs)" required><input type="number" name="deduction" min={0} step={1} required defaultValue={s.deduction} /></Field><Field label="Note"><input name="note" maxLength={200} defaultValue={s.note ?? ""} /></Field></div>
              {s.absent > 0 && <p className="muted">{s.absent} absent. One day is about {rs(Math.round(s.base / 30))}.</p>}</ActionForm>
              <ActionForm quiet submit="Delete this month" confirm={`Delete the ${monthName(s.month)} salary? Money already paid stays as an advance.`} action={deleteSalary.bind(null, s.id)} /></details></td>}</tr>)}
        </tbody></table>}</section>
      <section className="panel scroll"><h2>Payments</h2>{payments.length === 0 ? <p className="muted">No payments yet.</p> :
        <table className="cards"><thead><tr><th>Slip</th><th>Date</th><th>Paid by</th><th>Note</th><th className="num">Amount</th>{changePay && <th>Change</th>}</tr></thead><tbody>
          {payments.map((p) => <tr key={p.id}><td data-label="Slip"><Link href={`/teachers/payments/${p.id}`}>{slipNo(p.id)}</Link></td><td data-label="Date">{showDate(p.paid_on)}</td><td data-label="Paid by">{p.method}</td><td data-label="Note">{p.cancelled_at ? `Cancelled: ${p.cancel_reason}` : p.note}</td><td data-label="Amount" className="num">{p.cancelled_at ? <s>{rs(p.amount)}</s> : rs(p.amount)}</td>
            {changePay && <td data-label="Change" className="act"><ActionForm className="inline" quiet submit="Delete" confirm={`Delete ${slipNo(p.id)} (${rs(p.amount)}) for good? No record of it is kept.${p.cancelled_at ? "" : " The amount becomes due again."}`} action={deleteSalaryPayment.bind(null, p.id)} /></td>}</tr>)}
        </tbody></table>}</section>
      </>}
      <section className="panel scroll"><h2>Attendance</h2>{attendance.length === 0 ? <p className="muted">Not marked yet.</p> :
        <table className="tight"><thead><tr><th>Month</th><th className="num">Present</th><th className="num">Absent</th><th className="num">Leave</th><th className="num">Half day</th></tr></thead><tbody>
          {attendance.map((a) => <tr key={a.month}><td>{monthName(a.month)}</td><td className="num">{a.present}</td><td className="num">{a.absent}</td><td className="num">{a.leave}</td><td className="num">{a.half}</td></tr>)}</tbody></table>}</section>
      <section className="panel"><dl className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
      {staff && <ActionForm action={setTeacherStatus.bind(null, t.id)} quiet submit={left ? "Make active again" : "Mark as left school"} confirm={left ? undefined : `Mark ${t.name} as left? Their classes become free. Unpaid salary stays on record.`}><input type="hidden" name="status" value={left ? "active" : "left"} /></ActionForm>}
    </>
  );
}
