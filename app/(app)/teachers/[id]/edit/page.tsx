import { notFound } from "next/navigation";
import { saveTeacher } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { TeacherInputs } from "@/components/teacher-inputs";
import { can } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { one } from "@/lib/db";
import { toId } from "@/lib/family";

export default async function EditTeacher({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("teachers");
  const t = await one("SELECT * FROM teachers WHERE id = $1", [toId((await params).id)]);
  if (!t) notFound();
  return <><div className="head"><h1>Edit {t.name}</h1></div><ActionForm className="panel" action={saveTeacher.bind(null, t.id)} submit="Save teacher"><TeacherInputs pay={can(user, "salaries")} value={t} />
    {can(user, "salaries") && <p className="muted">A new salary applies from the next month you add. Months already added stay as they were.</p>}</ActionForm></>;
}
