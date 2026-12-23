import { notFound } from "next/navigation";
import { saveFamily } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { defaults, FamilyInputs } from "@/components/fields";
import { requireAccess } from "@/lib/auth";
import { one } from "@/lib/db";
import { toId } from "@/lib/family";

export default async function EditFamily({ params }: { params: Promise<{ id: string }> }) {
  await requireAccess("students");
  const f = await one("SELECT * FROM families WHERE id = $1", [toId((await params).id)]);
  if (!f) notFound();
  return <><div className="head"><h1>Edit {f.father_name}&apos;s family</h1></div><ActionForm className="panel" action={saveFamily.bind(null, f.id)} submit="Save family"><FamilyInputs bind={defaults(f)} /></ActionForm></>;
}
