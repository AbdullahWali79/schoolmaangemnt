import Link from "next/link";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { count, monthName, rs, today } from "@/lib/format";
import { whatsappUrl } from "@/lib/whatsapp";

export default async function Teachers({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const user = await requireAccess("teachers", "salaries");
  const pay = can(user, "salaries"), staff = can(user, "teachers");
  const status = (await searchParams).status === "left" ? "left" : "active";
  const month = today().slice(0, 7);
  const teachers = await rows(
    `SELECT t.id, t.name, t.designation, t.phone, t.monthly_salary, b.earned - b.paid AS balance,
       (SELECT string_agg(DISTINCT concat_ws(' ', c.name, tc.section), ', ') FROM teacher_classes tc JOIN classes c ON c.id = tc.class_id WHERE tc.teacher_id = t.id) AS classes,
       (SELECT count(*) FROM teacher_attendance a WHERE a.teacher_id = t.id AND a.status = 'Absent' AND to_char(a.day, 'YYYY-MM') = $2) AS absent,
       (SELECT status FROM teacher_attendance a WHERE a.teacher_id = t.id AND a.day = $3::date) AS today
     FROM teachers t JOIN teacher_balances b ON b.teacher_id = t.id WHERE t.status = $1 ORDER BY t.name`, [status, month, today()]);
  return (
    <>
      <div className="head"><h1>{status === "left" ? "Former teachers" : "Teachers"}</h1><div className="actions">{canEdit(user, "teachers") && <Link className="button" href="/teachers/new">New teacher</Link>}{staff && <><Link className="button secondary" href="/teachers/attendance">Attendance</Link></>}{pay && <Link className="button secondary" href="/teachers/salaries">Salaries</Link>}</div></div>
      <section className="panel scroll"><p className="muted">{count(teachers.length, "teacher", "teachers")} · <Link href={status === "left" ? "/teachers" : "/teachers?status=left"}>{status === "left" ? "Show current teachers" : "Show former teachers"}</Link></p>
        <table className="cards"><thead><tr><th>Teacher</th><th>Classes</th><th>WhatsApp</th><th>Today</th><th className="num">Absent in {monthName(month)}</th>{pay && <><th className="num">Salary</th><th className="num">Salary due</th></>}</tr></thead><tbody>
          {teachers.map((t) => <tr key={t.id}><td data-label="Teacher"><Link href={`/teachers/${t.id}`}>{t.name}</Link> <span className="muted">{t.designation}</span></td><td data-label="Classes">{t.classes ?? "Not assigned"}</td><td data-label="WhatsApp">{t.phone && <a href={whatsappUrl(t.phone, "") ?? `tel:${t.phone}`} target="_blank" rel="noreferrer">{t.phone}</a>}</td><td data-label="Today">{t.today ?? "Not marked"}</td><td data-label="Absent this month" className="num">{t.absent}</td>{pay && <><td data-label="Salary" className="num">{rs(t.monthly_salary)}</td><td data-label="Salary due" className="num">{t.balance < 0 ? `${rs(-t.balance)} advance` : rs(t.balance)}</td></>}</tr>)}
        </tbody></table></section>
    </>
  );
}
