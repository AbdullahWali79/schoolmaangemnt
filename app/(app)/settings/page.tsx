import { changePassword, saveClassFees } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Field, type ClassRow } from "@/components/fields";
import { requireAdmin } from "@/lib/auth";
import { rows } from "@/lib/db";

export default async function Settings() {
  const user = await requireAdmin();
  const classes = await rows<ClassRow>("SELECT id, name, monthly_fee, admission_fee FROM classes ORDER BY sort_order");
  return (
    <>
      <div className="head"><h1>Settings</h1></div>
      <ActionForm className="panel" action={saveClassFees} submit="Save class fees"><h2>Class fees (Rs)</h2>
        <table><thead><tr><th>Class</th><th>Monthly fee</th><th>Admission fee</th></tr></thead><tbody>{classes.map((c) => <tr key={c.id}><td>{c.name}</td>
          <td><input type="number" min={0} step={1} required name={`monthly_${c.id}`} defaultValue={c.monthly_fee} aria-label={`${c.name} monthly fee`} /></td>
          <td><input type="number" min={0} step={1} required name={`admission_${c.id}`} defaultValue={c.admission_fee} aria-label={`${c.name} admission fee`} /></td></tr>)}</tbody></table></ActionForm>
      <section className="panel" id="password"><h2>Change password</h2><p className="muted">{user.email}</p>
        <ActionForm action={changePassword} submit="Change password" resetOnOk><div className="grid">
          <Field label="Current password" required><input type="password" name="current" autoComplete="current-password" required /></Field>
          <Field label="New password (8 or more characters)" required><input type="password" name="next" autoComplete="new-password" minLength={8} required /></Field>
          <Field label="New password again" required><input type="password" name="confirm" autoComplete="new-password" minLength={8} required /></Field></div></ActionForm></section>
    </>
  );
}
