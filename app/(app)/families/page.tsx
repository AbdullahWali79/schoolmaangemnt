import Link from "next/link";
import { DuesPhone } from "@/components/dues-phone";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { phoneOrCnic } from "@/lib/family";
import { familyNo, rs } from "@/lib/format";

export default async function Families({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const user = await requireAccess("students", "fees");
  const fees = can(user, "fees");
  const q = String((await searchParams).q ?? "").trim().slice(0, 80);
  const number = q.match(/^(?:f-?)?0*(\d{1,9})$/i)?.[1];
  const families = await rows(
    `SELECT f.id, f.father_name, f.father_cnic, f.father_phone, f.whatsapp, b.billed - b.paid AS balance,
       (SELECT string_agg(s.name || ' (' || c.name || ')', ', ' ORDER BY c.sort_order DESC) FROM students s JOIN classes c ON c.id = s.class_id WHERE s.family_id = f.id AND s.status = 'active') AS children
     FROM families f JOIN family_balances b ON b.family_id = f.id
     WHERE $1 = '' OR strpos(lower(f.father_name), lower($1)) > 0 OR ($3 <> '' AND (strpos(replace(f.father_cnic, '-', ''), $3) > 0 OR strpos(f.whatsapp, $3) > 0 OR strpos(f.father_phone, $3) > 0)) OR f.id = $2
       OR EXISTS (SELECT 1 FROM students s WHERE s.family_id = f.id AND strpos(lower(s.name), lower($1)) > 0)
     ORDER BY f.father_name LIMIT 500`, [q, number ? Number(number) : 0, phoneOrCnic(q)]);
  return (
    <>
      <div className="head"><h1>Families</h1>{canEdit(user, "students") && <Link className="button" href="/admissions/new">New admission</Link>}</div>
      <form className="filter"><input type="search" name="q" defaultValue={q} aria-label="Search" placeholder="Father, child, CNIC, WhatsApp or family no." /><button className="button">Search</button></form>
      <section className="panel scroll"><p className="muted">{families.length === 500 ? "First 500 families. Search to narrow the list." : `${families.length} families`}</p>
        <table className="cards"><thead><tr><th>Family</th><th>Father</th><th>Children</th><th>WhatsApp</th>{fees && <th className="num">Balance</th>}</tr></thead><tbody>
          {families.map((f) => <tr key={f.id}><td data-label="Family"><Link href={`/families/${f.id}`}>{familyNo(f.id)}</Link></td><td data-label="Father">{f.father_name}<p className="muted">{f.father_cnic}</p></td><td data-label="Children">{f.children}</td><td data-label="WhatsApp"><DuesPhone family={f} childNames={f.children} due={fees ? f.balance : 0} /></td>{fees && <td data-label="Balance" className="num">{f.balance < 0 ? `${rs(-f.balance)} advance` : rs(f.balance)}</td>}</tr>)}
        </tbody></table></section>
    </>
  );
}
