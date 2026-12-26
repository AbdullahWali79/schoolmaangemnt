import Link from "next/link";
import { deleteTeacher } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { StaffCardButtons } from "@/components/staff-card";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { count, monthName, rs, today } from "@/lib/format";
import { photoUrl, photoVersion } from "@/lib/photo";
import { groupStaff } from "@/lib/staff";
import { whatsappUrl } from "@/lib/whatsapp";

const PrincipalIcon = () => (
  <span className="principal-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 3 1 8.5 12 14l9-4.5V16h2V8.5z" /><path d="M5 12.2V16c0 1.7 3.1 3.5 7 3.5s7-1.8 7-3.5v-3.8l-7 3.5z" /></svg></span>
);

export default async function Teachers({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const user = await requireAccess("teachers", "salaries");
  const pay = can(user, "salaries"), staff = can(user, "teachers");
  const status = (await searchParams).status === "left" ? "left" : "active";
  const remove = status === "left" && canEdit(user, "teachers");
  const month = today().slice(0, 7);
  const teachers = await rows(
    `SELECT t.id, t.name, t.designation, t.phone, t.monthly_salary, t.father_name, t.qualification, t.joining_date, ${photoVersion("teacher", "t.id")}, b.earned - b.paid AS balance,
       (SELECT string_agg(DISTINCT concat_ws(' ', c.name, tc.section), ', ') FROM teacher_classes tc JOIN classes c ON c.id = tc.class_id WHERE tc.teacher_id = t.id) AS classes,
       (SELECT count(*) FROM teacher_attendance a WHERE a.teacher_id = t.id AND a.status = 'Absent' AND to_char(a.day, 'YYYY-MM') = $2) AS absent,
       (SELECT status FROM teacher_attendance a WHERE a.teacher_id = t.id AND a.day = $3::date) AS today
     FROM teachers t JOIN teacher_balances b ON b.teacher_id = t.id WHERE t.status = $1 ORDER BY t.name`, [status, month, today()]);
  return (
    <>
      <div className="head"><h1>{status === "left" ? "Former teachers and staff" : "Teachers and staff"}</h1><div className="actions">{canEdit(user, "teachers") && <Link className="button" href="/teachers/new">New teacher</Link>}{canEdit(user, "teachers") && <Link className="button" href="/teachers/new?type=staff">New staff member</Link>}{staff && <><Link className="button secondary" href="/teachers/attendance">Attendance</Link></>}{pay && <Link className="button secondary" href="/teachers/salaries">Salaries</Link>}</div></div>
      <section className="panel scroll"><p className="muted">{count(teachers.length, "person", "people")} · <Link href={status === "left" ? "/teachers" : "/teachers?status=left"}>{status === "left" ? "Show current" : "Show former"}</Link></p>
        <table className="cards"><thead><tr><th>Name</th><th>Classes</th><th>WhatsApp</th><th>Today</th><th className="num wrap">Absent in {monthName(month)}</th>{pay && <><th className="num">Salary</th><th className="num">Salary due</th></>}{status === "active" && <th>Card</th>}{remove && <th>Change</th>}</tr></thead>{groupStaff(teachers as any[]).map(({ label, people }) => <tbody key={label}>
          <tr className="group"><th scope="rowgroup" colSpan={(pay ? 7 : 5) + (status === "active" || remove ? 1 : 0)}>{label}</th></tr>
          {people.map((t) => <tr key={t.id} className={label === "Principal" ? "principal" : undefined}><td data-label="Name">{label === "Principal" && <PrincipalIcon />}<Link href={`/teachers/${t.id}`}>{t.name}</Link> <span className="muted">{t.designation}</span></td><td data-label="Classes">{t.classes ?? (label === "Teachers" ? "Not assigned" : "")}</td><td data-label="WhatsApp">{t.phone && <a href={whatsappUrl(t.phone, "") ?? `tel:${t.phone}`} target="_blank" rel="noreferrer">{t.phone}</a>}</td><td data-label="Today">{t.today ?? "Not marked"}</td><td data-label="Absent this month" className="num">{t.absent}</td>{pay && <><td data-label="Salary" className="num">{rs(t.monthly_salary)}</td><td data-label="Salary due" className="num">{t.balance < 0 ? `${rs(-t.balance)} advance` : rs(t.balance)}</td></>}
            {status === "active" && <td data-label="Card"><StaffCardButtons person={{ id: t.id, name: t.name, designation: t.designation, father_name: t.father_name, qualification: t.qualification, joining_date: t.joining_date, classes: t.classes, photo: photoUrl("teacher", t.id, t.photo) }} /></td>}
            {remove && <td data-label="Change" className="act"><ActionForm className="inline" quiet submit="Delete" confirm={`Delete ${t.name} for good? Their attendance, salary records, payment slips and picture are deleted too. This cannot be undone.`} action={deleteTeacher.bind(null, t.id)} /></td>}</tr>)}
        </tbody>)}</table></section>
    </>
  );
}
