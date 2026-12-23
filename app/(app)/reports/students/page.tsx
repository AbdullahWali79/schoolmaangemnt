import Link from "next/link";
import { PrintButton } from "@/components/action-form";
import { DuesPhone } from "@/components/dues-phone";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { toId } from "@/lib/family";
import { count, rs } from "@/lib/format";
import { FEE_FILTERS, studentFees, type FeeFilter } from "@/lib/reports";

export default async function StudentFees({ searchParams }: { searchParams: Promise<{ fee?: string | string[]; class?: string | string[]; section?: string | string[] }> }) {
  await requireAccess("fees");
  const params = await searchParams;
  const fee: FeeFilter = Object.hasOwn(FEE_FILTERS, String(params.fee)) ? (String(params.fee) as FeeFilter) : "all";
  const classId = toId(String(params.class ?? ""));
  const section = String(params.section ?? "").slice(0, 20);
  const [classes, students] = await Promise.all([rows("SELECT id, name FROM classes ORDER BY sort_order"), studentFees(fee, classId, section)]);
  const sum = (key: "billed" | "due") => students.reduce((n, s) => n + s[key], 0);
  return (
    <>
      <p className="no-print"><Link href="/">Dashboard</Link></p>
      <div className="head"><h1>{FEE_FILTERS[fee]}{classId > 0 && `, ${classes.find((c) => c.id === classId)?.name ?? ""} ${section}`}</h1><PrintButton label="Print list" /></div>
      <form className="filter no-print" key={`${fee}-${classId}`}>
        <select name="fee" defaultValue={fee} aria-label="Fees">{Object.entries(FEE_FILTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="class" defaultValue={classId || ""} aria-label="Class"><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <button className="button">Show</button>
      </form>
      <section className="panel scroll"><p className="muted">{count(students.length, "student", "students")}</p>
        <table className="cards"><thead><tr><th>Student</th><th>Class</th><th>Father</th><th>WhatsApp</th><th className="num">Fees added</th><th className="num">Paid</th><th className="num">Pending</th></tr></thead><tbody>
          {students.map((s) => <tr key={s.id}><td data-label="Student"><Link href={`/students/${s.id}`}>{s.name}</Link>{s.status === "left" && " (left)"}</td><td data-label="Class">{s.class_name}</td><td data-label="Father"><Link href={`/families/${s.family_id}`}>{s.father_name}</Link></td>
            <td data-label="WhatsApp"><DuesPhone family={s} childNames={s.children} due={s.family_due} /></td><td data-label="Fees added" className="num">{rs(s.billed)}</td><td data-label="Paid" className="num">{rs(s.billed - s.due)}</td><td data-label="Pending" className="num">{rs(s.due)}</td></tr>)}
          {students.length > 0 && <tr className="total"><td colSpan={4}>Total</td><td data-label="Fees added" className="num">{rs(sum("billed"))}</td><td data-label="Paid" className="num">{rs(sum("billed") - sum("due"))}</td><td data-label="Pending" className="num">{rs(sum("due"))}</td></tr>}
        </tbody></table></section>
    </>
  );
}
