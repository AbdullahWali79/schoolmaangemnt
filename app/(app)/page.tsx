import Link from "next/link";
import { can, canEdit } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { one, rows } from "@/lib/db";
import { count, monthName, receiptNo, rs, showDate, today } from "@/lib/format";
import { feesByClass } from "@/lib/reports";

export default async function Dashboard() {
  const user = await requireUser();
  const people = can(user, "students", "fees"), fees = can(user, "fees"), teachers = can(user, "teachers"), salaries = can(user, "salaries"), expenses = can(user, "expenses");
  const date = today(), month = date.slice(0, 7);
  const [classes, money, receipts, staff, spent] = await Promise.all([
    feesByClass(),
    one(`SELECT COALESCE(sum(amount), 0)::int AS month, COALESCE(sum(amount) FILTER (WHERE paid_on = $2::date), 0)::int AS today, count(DISTINCT family_id) AS families
         FROM payments WHERE cancelled_at IS NULL AND to_char(paid_on, 'YYYY-MM') = $1`, [month, date]),
    rows(`SELECT p.id, p.amount, p.paid_on, p.family_id, f.father_name FROM payments p JOIN families f ON f.id = p.family_id
          WHERE p.cancelled_at IS NULL ORDER BY p.id DESC LIMIT 6`),
    one(`SELECT (SELECT count(*) FROM teachers WHERE status = 'active') AS teachers, (SELECT count(*) FROM teacher_attendance WHERE day = $1::date AND status = 'Absent') AS absent,
           (SELECT count(*) FROM teacher_attendance WHERE day = $1::date) AS marked, COALESCE(sum(GREATEST(earned - paid, 0)), 0)::int AS due, count(*) FILTER (WHERE earned > paid) AS unpaid
         FROM teacher_balances`, [date]),
    one(`SELECT COALESCE(sum(amount), 0)::int AS month, COALESCE(sum(amount) FILTER (WHERE spent_on = $2::date), 0)::int AS today
         FROM expenses WHERE cancelled_at IS NULL AND to_char(spent_on, 'YYYY-MM') = $1`, [month, date]),
  ]);
  const total = (key: "students" | "boys" | "girls" | "paid" | "pending" | "unbilled" | "due") => classes.reduce((n, c) => n + c[key], 0);
  const cell = (c: { id: number }, n: number, fee: string) => n ? <Link href={fees ? `/reports/students?class=${c.id}&fee=${fee}` : `/admissions?class=${c.id}`}>{n}</Link> : <span className="muted">0</span>;
  return (
    <>
      <div className="head"><h1>Dashboard</h1><div className="actions">{canEdit(user, "students") && <Link className="button" href="/admissions/new">New admission</Link>}{canEdit(user, "fees") && <Link className="button secondary" href="/fees">Receive fees</Link>}</div></div>
      <nav className="figures links" aria-label="Totals">
        {people && <Link href={fees ? "/reports/students" : "/admissions"}><span>Total students</span><strong>{total("students")}</strong><span>{count(total("boys"), "boy", "boys")}, {count(total("girls"), "girl", "girls")}</span></Link>}
        {fees && <><Link href="/reports/students?fee=pending"><span>Fees pending</span><strong>{rs(total("due"))}</strong><span>{count(total("pending"), "student", "students")}</span></Link>
        <Link href="/reports/students?fee=paid"><span>Fees cleared</span><strong>{total("paid")}</strong><span>students with nothing due</span></Link>
        <Link href={`/reports/received?month=${month}`}><span>Received in {monthName(month)}</span><strong>{rs(money.month)}</strong><span>{count(money.families, "family", "families")}, {rs(money.today)} today</span></Link></>}
        {teachers && <Link href="/teachers"><span>Teachers</span><strong>{staff.teachers}</strong><span>{staff.marked ? `${staff.absent} absent today` : "Attendance not marked today"}</span></Link>}
        {salaries && <Link href="/teachers/salaries"><span>Salaries due</span><strong>{rs(staff.due)}</strong><span>{count(staff.unpaid, "teacher", "teachers")}</span></Link>}
        {expenses && <Link href="/expenses"><span>Spent in {monthName(month)}</span><strong>{rs(spent.month)}</strong><span>{rs(spent.today)} today</span></Link>}
      </nav>
      {fees && total("unbilled") > 0 && <p><Link href="/reports/students?fee=unbilled">{count(total("unbilled"), "student", "students")}</Link> with no fee added yet. {canEdit(user, "fees") && <Link href="/fees">Add monthly fee</Link>}</p>}
      {people && <section className="panel scroll"><h2>Class by class</h2>
        <table className="tight"><thead><tr><th>Class</th><th className="num">Students</th>{fees && <><th className="num">Cleared</th><th className="num">Pending</th><th className="num">Pending amount</th></>}</tr></thead><tbody>
          {classes.map((c) => <tr key={c.id}><td>{c.name}</td><td className="num">{cell(c, c.students, "all")}</td>{fees && <><td className="num">{cell(c, c.paid, "paid")}</td><td className="num">{cell(c, c.pending, "pending")}</td><td className="num">{rs(c.due)}</td></>}</tr>)}
          <tr className="total"><td>Total</td><td className="num">{total("students")}</td>{fees && <><td className="num">{total("paid")}</td><td className="num">{total("pending")}</td><td className="num">{rs(total("due"))}</td></>}</tr>
        </tbody></table><p className="muted">Click any number to see the names.</p></section>}
      {fees && <section className="panel scroll"><h2>Latest payments</h2>{receipts.length === 0 ? <p className="muted">No payments yet.</p> :
        <table className="cards"><thead><tr><th>Receipt</th><th>Father</th><th>Date</th><th className="num">Amount</th></tr></thead><tbody>{receipts.map((p) => <tr key={p.id}><td data-label="Receipt"><Link href={`/receipts/${p.id}`}>{receiptNo(p.id)}</Link></td><td data-label="Father"><Link href={`/families/${p.family_id}`}>{p.father_name}</Link></td><td data-label="Date">{showDate(p.paid_on)}</td><td data-label="Amount" className="num">{rs(p.amount)}</td></tr>)}</tbody></table>}</section>}
    </>
  );
}
