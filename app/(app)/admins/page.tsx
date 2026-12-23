import { addAdmin, saveAdmin, setAdminActive, setAdminPassword } from "@/app/admin-actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { ACCESS, ACCESS_KEYS, type Access } from "@/lib/access";
import { requireSuper } from "@/lib/auth";
import { rows } from "@/lib/db";

type Admin = { id: number; name: string; email: string; access: string[]; active: boolean };

const accessName = (value: string) => `${ACCESS[value.split(":")[0] as Access][0]}${value.endsWith(":view") ? " (view only)" : ""}`;

function AdminFields({ admin }: { admin?: Admin }) {
  return (
    <>
      <div className="grid">
        <Field label="Name" required><input name="name" required maxLength={120} defaultValue={admin?.name} autoComplete="off" /></Field>
        <Field label="Email" required><input type="email" name="email" required maxLength={200} defaultValue={admin?.email} autoComplete="off" /></Field>
        {!admin && <Field label="Password (8 or more characters)" required><input type="password" name="password" required minLength={8} autoComplete="new-password" /></Field>}
      </div>
      <fieldset className="access"><legend>Access</legend>
        {ACCESS_KEYS.map((key) => (
          <label key={key}><span>{ACCESS[key][0]}<small className="muted">{ACCESS[key][1]}</small></span>
            <select name={`access_${key}`} defaultValue={admin?.access.find((a) => a.split(":")[0] === key) ?? ""}><option value="">No access</option><option value={`${key}:view`}>View only</option><option value={key}>View and edit</option></select></label>
        ))}
      </fieldset>
    </>
  );
}

export default async function Admins() {
  await requireSuper();
  const admins = await rows<Admin>("SELECT id, name, email, access, active FROM users WHERE role = 'admin' ORDER BY active DESC, name");
  return (
    <>
      <div className="head"><h1>Admins</h1></div>
      {admins.map((a) => (
        <details className="panel class-row" key={a.id}>
          <summary>{a.name} <span className="muted">{a.active ? a.access.map(accessName).join(", ") : "Login blocked"}</span></summary>
          <ActionForm action={saveAdmin.bind(null, a.id)} submit="Save access"><AdminFields admin={a} /></ActionForm>
          <h3>Forgot password?</h3>
          <ActionForm className="month-form" action={setAdminPassword.bind(null, a.id)} submit="Set new password" resetOnOk><Field label="New password"><input type="password" name="password" required minLength={8} autoComplete="new-password" /></Field></ActionForm>
          <ActionForm quiet action={setAdminActive.bind(null, a.id)} submit={a.active ? "Block login" : "Allow login again"} confirm={a.active ? `Block ${a.name}? They are signed out at once. Their receipts and records stay.` : undefined}><input type="hidden" name="active" value={a.active ? "no" : "yes"} /></ActionForm>
        </details>
      ))}
      <section className="panel"><h2>Add an admin</h2><ActionForm action={addAdmin} submit="Add admin" resetOnOk><AdminFields />
        <p className="muted">View only shows the pages without any form or edit button. Give the email and password to this person yourself. Only you, the superadmin, can open this page.</p></ActionForm></section>
    </>
  );
}
