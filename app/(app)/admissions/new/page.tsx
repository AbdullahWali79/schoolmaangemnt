import { AdmissionForm } from "@/components/admission-form";
import type { ClassRow } from "@/components/fields";
import { requireAdmin } from "@/lib/auth";
import { rows } from "@/lib/db";
import { familyLedger, toId } from "@/lib/family";
import { today } from "@/lib/format";

export default async function NewAdmission({ searchParams }: { searchParams: Promise<{ family?: string | string[] }> }) {
  await requireAdmin();
  const id = toId(String((await searchParams).family ?? ""));
  const [classes, linked] = await Promise.all([
    rows<ClassRow>("SELECT id, name, monthly_fee, admission_fee FROM classes ORDER BY sort_order"),
    id ? familyLedger(id) : undefined,
  ]);
  const f = linked?.family;
  return (
    <>
      <div className="head"><h1>Admission form <span className="urdu" lang="ur" dir="rtl">داخلہ فارم</span></h1></div>
      <AdmissionForm classes={classes} date={today()} linked={f && {
        id: f.id, father_name: f.father_name, father_cnic: f.father_cnic, father_phone: f.father_phone, address: f.address,
        children: linked.children.filter((c) => c.status === "active").map((c) => `${c.name} (${c.class_name})`),
      }} />
    </>
  );
}
