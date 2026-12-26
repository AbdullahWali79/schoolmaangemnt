import Link from "next/link";
import { notFound } from "next/navigation";
import { setStudentStatus } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { admissionNo, familyNo, rs, showDate } from "@/lib/format";
import { photoUrl } from "@/lib/photo";
import { getStudent } from "@/lib/student";

export default async function Student({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("students", "fees");
  const s = await getStudent((await params).id);
  if (!s) notFound();
  const siblings = await rows(`SELECT s.id, s.name, c.name AS class_name FROM students s JOIN classes c ON c.id = s.class_id
    WHERE s.family_id = $1 AND s.id <> $2 AND s.status = 'active' ORDER BY c.sort_order DESC`, [s.family_id, s.id]);
  const fees = can(user, "fees");
  const facts = [["Class", `${s.class_name} ${s.section ?? ""}`], ["Boy or girl", s.gender === "Male" ? "Boy" : "Girl"], ["Date of birth", showDate(s.dob)], ["B-Form", s.b_form],
    ["Religion", s.religion], ["Admission date", showDate(s.admission_date)], ["Monthly fee", fees && rs(Math.max(0, s.monthly_fee - s.monthly_concession))], ["Concession", fees && rs(s.monthly_concession)],
    ["Previous school", s.previous_school], ["Previous class", s.previous_class], ["Illness or allergy", s.medical_notes], ["Left on", showDate(s.left_on)]];
  return (
    <>
      <div className="head"><div className="person">{s.photo && <img className="face" src={photoUrl("student", s.id, s.photo)} alt={`Picture of ${s.name}`} />}<div><h1>{s.name}</h1><p className="muted">{admissionNo(s.id)} · {s.status === "left" ? "Left school" : s.class_name}</p></div></div>
        <div className="actions"><Link className="button" href={`/families/${s.family_id}`}>{fees ? "Family fees" : "Family"}</Link><Link className="button secondary" href={`/students/${s.id}/print`}>Print form</Link>{canEdit(user, "students") && <Link className="button secondary" href={`/students/${s.id}/edit`}>Edit</Link>}</div></div>
      <section className="panel"><dl className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
      <section className="panel"><h2>Family <Link href={`/families/${s.family_id}`}>{familyNo(s.family_id)}</Link></h2>
        <p>Father: {s.father_name} · {s.father_cnic} · {s.whatsapp ?? s.father_phone}</p><p>{s.address}</p>
        <p>Brothers and sisters here: {siblings.length === 0 ? "none" : siblings.map((x, i) => <span key={x.id}>{i > 0 && ", "}<Link href={`/students/${x.id}`}>{x.name}</Link> ({x.class_name})</span>)}</p>
      </section>
      {canEdit(user, "students") && <ActionForm action={setStudentStatus.bind(null, s.id)} quiet submit={s.status === "left" ? "Make active again" : "Mark as left school"} confirm={s.status === "left" ? undefined : `Mark ${s.name} as left? Unpaid dues stay on the family account.`}>
        <input type="hidden" name="status" value={s.status === "left" ? "active" : "left"} />
      </ActionForm>}
    </>
  );
}
