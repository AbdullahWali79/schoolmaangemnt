import Link from "next/link";
import { FeeSlips } from "@/components/fee-slips";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { toId } from "@/lib/family";
import { count, rs, today } from "@/lib/format";
import { familySlips, SLIP_LIMIT } from "@/lib/reports";

type Params = { fee?: string | string[]; class?: string | string[]; q?: string | string[]; family?: string | string[] };

export default async function Slips({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAccess("fees");
  const params = await searchParams;
  const familyId = toId(String(params.family ?? ""));
  const all = params.fee === "all" || familyId > 0; // one chosen family is shown even when nothing is due
  const classId = toId(String(params.class ?? "")), q = String(params.q ?? "").trim().slice(0, 80);
  const [classes, families] = await Promise.all([rows("SELECT id, name FROM classes ORDER BY sort_order"), familySlips({ all, classId, q, familyId })]);
  return (
    <>
      <p className="no-print"><Link href="/fees">Fees</Link></p>
      <div className="head no-print"><h1>Family fee slips</h1></div>
      <form className="filter no-print" key={`${all}-${classId}-${q}-${familyId}`}>
        <input type="search" name="q" defaultValue={q} aria-label="Search" placeholder="Father, child, WhatsApp or family no." />
        <select name="class" defaultValue={classId || ""} aria-label="Class"><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="fee" defaultValue={all ? "all" : "pending"} aria-label="Fees"><option value="pending">Fees pending</option><option value="all">All families</option></select>
        <button className="button secondary">Show</button>
      </form>
      <p className="muted no-print">{families.length === SLIP_LIMIT ? `First ${SLIP_LIMIT} families. Choose a class to narrow the list. ` : ""}{count(families.length, "family", "families")}, {count(Math.ceil(families.length / 6), "Letter page", "Letter pages")}, {rs(families.reduce((n, f) => n + f.due, 0))} pending. {familyId > 0 && <Link href="/fees/slips">Show all families</Link>}</p>
      <FeeSlips families={families} date={today()} />
    </>
  );
}
