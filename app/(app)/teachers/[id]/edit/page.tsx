import { notFound } from "next/navigation";
import { saveTeacher } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { TeacherInputs } from "@/components/teacher-inputs";
import { canEdit } from "@/lib/access";
import { requireEdit } from "@/lib/auth";
import { one } from "@/lib/db";
import { toId } from "@/lib/family";
import { photoVersion } from "@/lib/photo";

export default async function EditTeacher({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireEdit("teachers");
  const t = await one(`SELECT t.*, ${photoVersion("teacher", "t.id")} FROM teachers t WHERE t.id = $1`, [toId((await params).id)]);
  if (!t) notFound();
  return <><div className="head"><h1>Edit {t.name}</h1></div><ActionForm className="panel" action={saveTeacher.bind(null, t.id)} submit="Save teacher"><TeacherInputs pay={canEdit(user, "salaries")} value={t} />
    {canEdit(user, "salaries") && <p className="muted">A new salary applies from the next month you add. Months already added stay as they were.</p>}</ActionForm></>;
}
