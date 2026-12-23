import { redirect } from "next/navigation";
import { login } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { currentUser } from "@/lib/auth";
import { CITY, SCHOOL } from "@/lib/format";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <div className="login"><div className="panel">
      <h1>{SCHOOL}</h1><p className="muted">{CITY} · Office login</p>
      <ActionForm action={login} submit="Log in">
        <Field label="Email"><input name="email" type="email" autoComplete="username" required /></Field>
        <Field label="Password"><input name="password" type="password" autoComplete="current-password" required /></Field>
      </ActionForm>
    </div></div>
  );
}
