import { notFound } from "next/navigation";
import { saveStudent } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { defaults, StudentInputs } from "@/components/fields";
import { canEdit } from "@/lib/access";
import { requireEdit } from "@/lib/auth";
import { getClasses } from "@/lib/classes";
import { photoUrl } from "@/lib/photo";
import { getStudent } from "@/lib/student";

export default async function EditStudent({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireEdit("students");
  const [s, classes] = await Promise.all([getStudent((await params).id), getClasses()]);
  if (!s) notFound();
  return <><div className="head"><h1>Edit {s.name}</h1></div><ActionForm className="panel" action={saveStudent.bind(null, s.id)} submit="Save student"><StudentInputs photo={{ current: photoUrl("student", s.id, s.photo) }} bind={defaults(s)} classes={classes} fees={canEdit(user, "fees")} /></ActionForm></>;
}
