import Link from "next/link";
import { saveAttendance } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { monthName, showDate, today } from "@/lib/format";
import { isoDate } from "@/lib/schemas";

export default async function Attendance({ searchParams }: { searchParams: Promise<{ day?: string | string[] }> }) {
  const edit = canEdit(await requireAccess("teachers"), "teachers");
  const asked = isoDate.safeParse((await searchParams).day);
  const day = asked.success && asked.data <= today() ? asked.data : today();
  const teachers = await rows(
    `SELECT t.id, t.name, (SELECT status FROM teacher_attendance a WHERE a.teacher_id = t.id AND a.day = $1::date) AS mark,
       count(m.*) FILTER (WHERE m.status = 'Present') AS present, count(m.*) FILTER (WHERE m.status = 'Absent') AS absent,
       count(m.*) FILTER (WHERE m.status = 'Leave') AS leave, count(m.*) FILTER (WHERE m.status = 'Half day') AS half
     FROM teachers t LEFT JOIN teacher_attendance m ON m.teacher_id = t.id AND to_char(m.day, 'YYYY-MM') = $2
     WHERE (t.joining_date IS NULL OR t.joining_date <= $1::date) AND (t.status = 'active' OR t.left_on >= $1::date) GROUP BY t.id ORDER BY t.name`, [day, day.slice(0, 7)]);
  const saved = teachers.some((t) => t.mark);
  return (
    <>
      <p><Link href="/teachers">Teachers</Link></p>
      <div className="head"><h1>Teacher attendance</h1></div>
      <form className="filter" key={day}><input type="date" name="day" defaultValue={day} max={today()} aria-label="Date" required /><button className="button secondary">Show day</button></form>
      <section className="panel"><h2>{showDate(day)} <span className={saved ? "ok" : "error"}>{saved ? "Saved" : "Not marked yet"}</span></h2>
        {teachers.length === 0 ? <p>No teachers on this date. {edit && <Link href="/teachers/new">Add a teacher</Link>}</p> : !edit ?
          <table><tbody>{teachers.map((t) => <tr key={t.id}><td>{t.name}</td><td>{t.mark ?? "Not marked"}</td></tr>)}</tbody></table> :
          <ActionForm key={day} action={saveAttendance.bind(null, day)} submit="Save attendance">
            <table><tbody>{teachers.map((t) => <tr key={t.id}><td><label htmlFor={`t${t.id}`}>{t.name}</label></td><td><select id={`t${t.id}`} name={`t${t.id}`} defaultValue={t.mark ?? "Present"}><option>Present</option><option>Absent</option><option>Leave</option><option>Half day</option></select></td></tr>)}</tbody></table>
          </ActionForm>}</section>
      <section className="panel scroll"><h2>{monthName(day.slice(0, 7))}</h2><table className="tight"><thead><tr><th>Teacher</th><th className="num">Present</th><th className="num">Absent</th><th className="num">Leave</th><th className="num">Half day</th></tr></thead><tbody>
        {teachers.map((t) => <tr key={t.id}><td><Link href={`/teachers/${t.id}`}>{t.name}</Link></td><td className="num">{t.present}</td><td className="num">{t.absent}</td><td className="num">{t.leave}</td><td className="num">{t.half}</td></tr>)}</tbody></table></section>
    </>
  );
}
