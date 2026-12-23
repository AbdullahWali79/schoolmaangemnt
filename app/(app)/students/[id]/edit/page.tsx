import { notFound } from "next/navigation";
import { saveStudent } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { defaults, StudentInputs, type ClassRow } from "@/components/fields";
import { requireAdmin } from "@/lib/auth";
import { rows } from "@/lib/db";
import { getStudent } from "@/lib/student";

export default async function EditStudent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const [s, classes] = await Promise.all([getStudent((await params).id), rows<ClassRow>("SELECT id, name, monthly_fee, admission_fee FROM classes ORDER BY sort_order")]);
  if (!s) notFound();
  return <><div className="head"><h1>Edit {s.name}</h1></div><ActionForm className="panel" action={saveStudent.bind(null, s.id)} submit="Save student"><StudentInputs bind={defaults(s)} classes={classes} /></ActionForm></>;
}
