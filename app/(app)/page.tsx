import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { one, rows } from "@/lib/db";
import { admissionNo, monthName, rs, showDate, today } from "@/lib/format";

export default async function Home() {
  await requireAdmin();
  const month = today().slice(0, 7);
  const [totals, strength, recent] = await Promise.all([
    one(`SELECT (SELECT count(*) FROM students WHERE status = 'active') AS students,
           (SELECT count(DISTINCT family_id) FROM students WHERE status = 'active') AS families,
           (SELECT COALESCE(sum(amount), 0) FROM payments WHERE cancelled_at IS NULL AND to_char(paid_on, 'YYYY-MM') = $1) AS received,
           (SELECT COALESCE(sum(GREATEST(billed - paid, 0)), 0) FROM family_balances) AS due`, [month]),
    rows(`SELECT c.id, c.name, count(s.id) FILTER (WHERE s.gender = 'Male') AS boys, count(s.id) FILTER (WHERE s.gender = 'Female') AS girls
          FROM classes c LEFT JOIN students s ON s.class_id = c.id AND s.status = 'active' GROUP BY c.id ORDER BY c.sort_order`),
    rows(`SELECT s.id, s.name, s.admission_date, c.name AS class_name, f.father_name FROM students s
          JOIN classes c ON c.id = s.class_id JOIN families f ON f.id = s.family_id ORDER BY s.id DESC LIMIT 8`),
  ]);
  return (
    <>
      <div className="head"><h1>School office</h1><div className="actions"><Link className="button" href="/admissions/new">New admission</Link><Link className="button secondary" href="/fees">Receive fees</Link></div></div>
      <dl className="figures">
        <div><dt>Students</dt><dd>{totals.students}</dd></div><div><dt>Families</dt><dd>{totals.families}</dd></div>
        <div><dt>Received in {monthName(month)}</dt><dd>{rs(totals.received)}</dd></div><div><dt>Total dues</dt><dd>{rs(totals.due)}</dd></div>
      </dl>
      <div className="two">
        <section className="panel"><h2>Class strength</h2><table><thead><tr><th>Class</th><th className="num">Boys</th><th className="num">Girls</th><th className="num">Total</th></tr></thead><tbody>
          {strength.map((c) => <tr key={c.id}><td><Link href={`/admissions?class=${c.id}`}>{c.name}</Link></td><td className="num">{c.boys}</td><td className="num">{c.girls}</td><td className="num">{c.boys + c.girls}</td></tr>)}
        </tbody></table></section>
        <section className="panel"><h2>Latest admissions</h2>{recent.length === 0 ? <p>No students yet. Set the class fees in <Link href="/settings">Settings</Link>, then add the first admission.</p> :
          <table><tbody>{recent.map((s) => <tr key={s.id}><td><Link href={`/students/${s.id}`}>{s.name}</Link><p className="muted">{s.father_name}</p></td><td>{s.class_name}<p className="muted">{admissionNo(s.id)}</p></td><td className="num">{showDate(s.admission_date)}</td></tr>)}</tbody></table>}
        </section>
      </div>
    </>
  );
}
