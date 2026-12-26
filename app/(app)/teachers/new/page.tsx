import { saveTeacher } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { TeacherInputs } from "@/components/teacher-inputs";
import { canEdit } from "@/lib/access";
import { requireEdit } from "@/lib/auth";
import { today } from "@/lib/format";

export default async function NewTeacher({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const user = await requireEdit("teachers");
  const staff = (await searchParams).type === "staff";
  return <><div className="head"><h1>{staff ? "New staff member" : "New teacher"}</h1></div><ActionForm key={staff ? "staff" : "teacher"} className="panel" action={saveTeacher.bind(null, null)} submit={staff ? "Add staff member" : "Add teacher"}><TeacherInputs staff={staff} pay={canEdit(user, "salaries")} value={{ joining_date: today() }} /></ActionForm></>;
}
