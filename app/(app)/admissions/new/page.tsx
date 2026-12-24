import { AdmissionForm } from "@/components/admission-form";
import { canEdit } from "@/lib/access";
import { requireEdit } from "@/lib/auth";
import { getClasses } from "@/lib/classes";
import { familyLedger, toId } from "@/lib/family";
import { today } from "@/lib/format";

export default async function NewAdmission({ searchParams }: { searchParams: Promise<{ family?: string | string[] }> }) {
  const user = await requireEdit("students");
  const id = toId(String((await searchParams).family ?? ""));
  const [classes, linked] = await Promise.all([
    getClasses(),
    id ? familyLedger(id) : undefined,
  ]);
  const f = linked?.family;
  return (
    <>
      <div className="head"><h1>Admission form <span className="urdu" lang="ur" dir="rtl">داخلہ فارم</span></h1></div>
      <AdmissionForm fees={canEdit(user, "fees")} classes={classes} date={today()} linked={f && {
        id: f.id, father_name: f.father_name, father_cnic: f.father_cnic, phone: f.whatsapp ?? f.father_phone, address: f.address,
        children: linked.children.filter((c) => c.status === "active").map((c) => `${c.name} (${c.class_name})`),
      }} />
    </>
  );
}
