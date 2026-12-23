import { notFound } from "next/navigation";
import { saveStudent } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { defaults, StudentInputs } from "@/components/fields";
import { can } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { getClasses } from "@/lib/classes";
import { getStudent } from "@/lib/student";

export default async function EditStudent({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccess("students");
  const [s, classes] = await Promise.all([getStudent((await params).id), getClasses()]);
  if (!s) notFound();
  return <><div className="head"><h1>Edit {s.name}</h1></div><ActionForm className="panel" action={saveStudent.bind(null, s.id)} submit="Save student"><StudentInputs bind={defaults(s)} classes={classes} fees={can(user, "fees")} /></ActionForm></>;
}
