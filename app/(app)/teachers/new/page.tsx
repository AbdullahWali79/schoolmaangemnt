import { saveTeacher } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { TeacherInputs } from "@/components/teacher-inputs";
import { canEdit } from "@/lib/access";
import { requireEdit } from "@/lib/auth";
import { today } from "@/lib/format";

export default async function NewTeacher() {
  const user = await requireEdit("teachers");
  return <><div className="head"><h1>New teacher</h1></div><ActionForm className="panel" action={saveTeacher.bind(null, null)} submit="Add teacher"><TeacherInputs pay={canEdit(user, "salaries")} value={{ joining_date: today() }} /></ActionForm></>;
}
