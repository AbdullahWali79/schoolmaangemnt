import { notFound } from "next/navigation";
import { PrintButton } from "@/components/action-form";
import { requireAccess } from "@/lib/auth";
import { admissionNo, CITY, familyNo, SCHOOL, showDate } from "@/lib/format";
import { photoUrl } from "@/lib/photo";
import { getStudent } from "@/lib/student";

export default async function PrintForm({ params }: { params: Promise<{ id: string }> }) {
  await requireAccess("students", "fees");
  const s = await getStudent((await params).id);
  if (!s) notFound();
  const cells: [string, string | null][] = [["Admission no.", admissionNo(s.id)], ["Admission date", showDate(s.admission_date)], ["Family no.", familyNo(s.family_id)], ["Class", `${s.class_name} ${s.section ?? ""}`],
    ["Student's name", s.name], ["Boy or girl", s.gender === "Male" ? "Boy" : "Girl"], ["Date of birth", showDate(s.dob)], ["B-Form no.", s.b_form], ["Father's name", s.father_name], ["Father's CNIC", s.father_cnic],
    ["Father's mobile", s.father_phone], ["Father's occupation", s.father_occupation], ["Mother's name", s.mother_name], ["WhatsApp", s.whatsapp], ["Guardian", [s.guardian_name, s.guardian_relation && `(${s.guardian_relation})`].filter(Boolean).join(" ")], ["Guardian's mobile", s.guardian_phone],
    ["Religion", s.religion], ["Caste", s.caste], ["Previous school", s.previous_school], ["Previous class", s.previous_class]];
  const lines = Array.from({ length: cells.length / 2 }, (_, i) => cells.slice(i * 2, i * 2 + 2));
  return (
    <>
      <div className="head no-print"><h1>Admission form</h1><PrintButton /></div>
      <article className="sheet">
        <header><div><h1>{SCHOOL}</h1><p>{CITY}</p><p><strong>Admission form</strong> <span className="urdu" lang="ur" dir="rtl">داخلہ فارم</span></p></div><div className="photo">{s.photo ? <img src={photoUrl("student", s.id, s.photo)} alt={`Picture of ${s.name}`} /> : "Photo"}</div></header>
        <table className="form-lines"><tbody>
          {lines.map((line) => <tr key={line[0][0]}>{line.flatMap(([k, v]) => [<td key={k}>{k}</td>, <td key={`${k}-value`}>{v}</td>])}</tr>)}
          <tr><td>Address</td><td colSpan={3}>{s.address}</td></tr><tr><td>Illness or allergy</td><td colSpan={3}>{s.medical_notes}</td></tr>
        </tbody></table>
        <p className="urdu" lang="ur" dir="rtl">میں تصدیق کرتا / کرتی ہوں کہ اوپر دی گئی تمام معلومات درست ہیں اور میں سکول کے قواعد و ضوابط کی پابندی کروں گا / گی۔</p>
        <div className="signs"><span>Father / guardian</span><span>Office</span><span>Principal</span></div>
      </article>
    </>
  );
}
