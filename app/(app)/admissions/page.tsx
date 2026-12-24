import Link from "next/link";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { phoneOrCnic, toId } from "@/lib/family";
import { admissionNo, familyNo } from "@/lib/format";

type Search = Promise<{ q?: string | string[]; class?: string | string[]; status?: string | string[]; section?: string | string[] }>;

export default async function Students({ searchParams }: { searchParams: Search }) {
  const user = await requireAccess("students", "fees");
  const params = await searchParams;
  const q = String(params.q ?? "").trim().slice(0, 80);
  const classId = toId(String(params.class ?? ""));
  const status = params.status === "left" ? "left" : "active";
  const section = String(params.section ?? "").slice(0, 20);
  const number = q.match(/^(?:nss-?)?0*(\d{1,9})$/i)?.[1];
  const [classes, students] = await Promise.all([
    rows("SELECT id, name FROM classes ORDER BY sort_order"),
    rows(`SELECT s.id, s.name, s.section, s.family_id, c.name AS class_name, f.father_name, COALESCE(f.whatsapp, f.father_phone) AS phone
          FROM students s JOIN classes c ON c.id = s.class_id JOIN families f ON f.id = s.family_id
          WHERE s.status = $1 AND ($2 = 0 OR s.class_id = $2)
            AND ($3 = '' OR strpos(lower(s.name), lower($3)) > 0 OR strpos(lower(f.father_name), lower($3)) > 0
                 OR ($5 <> '' AND (strpos(replace(f.father_cnic, '-', ''), $5) > 0 OR strpos(f.whatsapp, $5) > 0 OR strpos(f.father_phone, $5) > 0)) OR s.id = $4) AND ($6 = '' OR s.section = $6)
          ORDER BY c.sort_order, s.name LIMIT 500`, [status, classId, q, number ? Number(number) : 0, phoneOrCnic(q), section]),
  ]);
  return (
    <>
      <div className="head"><h1>Students{section && `, section ${section}`}</h1>{canEdit(user, "students") && <Link className="button" href="/admissions/new">New admission</Link>}</div>
      <form className="filter">
        <input type="search" name="q" defaultValue={q} aria-label="Search" placeholder="Name, father, WhatsApp or admission no." />
        <select name="class" defaultValue={classId || ""} aria-label="Class"><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="status" defaultValue={status} aria-label="Status"><option value="active">Studying now</option><option value="left">Left school</option></select>
        <button className="button">Search</button>
      </form>
      <section className="panel scroll"><p className="muted">{students.length === 500 ? "First 500 students. Search to narrow the list." : `${students.length} students`}</p>
        <table className="cards"><thead><tr><th>Adm. no.</th><th>Student</th><th>Father</th><th>Class</th><th>WhatsApp</th><th>Family</th></tr></thead><tbody>
          {students.map((s) => <tr key={s.id}><td data-label="Adm. no.">{admissionNo(s.id)}</td><td data-label="Student"><Link href={`/students/${s.id}`}>{s.name}</Link></td><td data-label="Father">{s.father_name}</td><td data-label="Class">{s.class_name} {s.section}</td><td data-label="WhatsApp">{s.phone}</td><td data-label="Family"><Link href={`/families/${s.family_id}`}>{familyNo(s.family_id)}</Link></td></tr>)}
        </tbody></table>
      </section>
    </>
  );
}
