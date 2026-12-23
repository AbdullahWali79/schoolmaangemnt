import Link from "next/link";
import type { ReactNode } from "react";
import { addClass, addSection, deleteClass, deleteSection, renameClass } from "@/app/staff-actions";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/fields";
import { can, canEdit } from "@/lib/access";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { count, rs } from "@/lib/format";

export default async function Classes() {
  const user = await requireAccess("classes");
  const edit = canEdit(user, "classes");
  const [classes, sections, teachers] = await Promise.all([
    rows(`SELECT c.*, (SELECT count(*) FROM students s WHERE s.class_id = c.id AND s.status = 'active') AS students FROM classes c ORDER BY c.sort_order`),
    rows(`SELECT x.*, (SELECT count(*) FROM students s WHERE s.class_id = x.class_id AND s.section = x.name AND s.status = 'active') AS students FROM sections x ORDER BY x.name`),
    rows(`SELECT tc.id, tc.class_id, tc.section, tc.subject, tc.incharge, t.id AS teacher_id, t.name FROM teacher_classes tc JOIN teachers t ON t.id = tc.teacher_id ORDER BY tc.incharge DESC, tc.section NULLS FIRST, t.name`),
  ]);
  return (
    <>
      <div className="head"><h1>Classes and sections</h1></div>
      {classes.map((c) => {
        const mine = sections.filter((x) => x.class_id === c.id), staff = teachers.filter((t) => t.class_id === c.id);
        return (
          <details className="panel class-row" key={c.id}>
            <summary>{c.name} <span className="muted">{count(c.students, "student", "students")}{mine.length > 0 && ` · Section${mine.length > 1 ? "s" : ""} ${mine.map((x) => x.name).join(", ")}`}{staff.some((t) => t.incharge) && ` · ${staff.filter((t) => t.incharge).map((t) => t.name).join(", ")}`}</span></summary>
            <p>Monthly fee {rs(c.monthly_fee)}, admission fee {rs(c.admission_fee)}.{edit && <> <Link href="/settings">Change fees</Link></>}{can(user, "students", "fees") && <> · <Link href={`/admissions?class=${c.id}`}>See students</Link></>}</p>
            <h3>Sections</h3>
            {mine.map((x) => <div className="chips" key={x.id}><SeeStudents show={can(user, "students", "fees")} href={`/admissions?class=${c.id}&section=${encodeURIComponent(x.name)}`}>Section {x.name}, {count(x.students, "student", "students")}</SeeStudents>
              {edit && <ActionForm className="inline" quiet submit="Delete" confirm={`Delete section ${x.name} of ${c.name}? Teachers assigned to it are unassigned.`} action={deleteSection.bind(null, x.id)} />}</div>)}
            {!edit && mine.length === 0 && <p className="muted">No sections.</p>}
            {edit && <ActionForm className="month-form" action={addSection.bind(null, c.id)} submit="Add section" resetOnOk><Field label="New section"><input name="name" required maxLength={20} placeholder="A" /></Field></ActionForm>}
            <h3>Teachers</h3>
            {staff.length === 0 ? <p className="muted">No teacher assigned.{canEdit(user, "teachers") && " Open a teacher to assign this class."}</p> : <ul>{staff.map((t) => <li key={t.id}>{can(user, "teachers", "salaries") ? <Link href={`/teachers/${t.teacher_id}`}>{t.name}</Link> : t.name}{[t.incharge && "incharge", t.section && `section ${t.section}`, t.subject].filter(Boolean).map((x) => `, ${x}`)}</li>)}</ul>}
            {edit && <><h3>Change class</h3>
            <ActionForm className="month-form" action={renameClass.bind(null, c.id)} submit="Save name"><Field label="Class name"><input name="name" required maxLength={40} defaultValue={c.name} /></Field></ActionForm>
            <ActionForm quiet submit={`Delete ${c.name}`} confirm={`Delete ${c.name} and its sections?`} action={deleteClass.bind(null, c.id)} /></>}
          </details>
        );
      })}
      {edit && <section className="panel"><h2>Add a class</h2><ActionForm action={addClass} submit="Add class" resetOnOk><div className="grid">
        <Field label="Class name" required><input name="name" required maxLength={40} placeholder="Class 9" /></Field>
        <Field label="Comes after"><select name="after" key={classes.at(-1)?.id} defaultValue={classes.at(-1)?.id ?? 0}><option value={0}>First class</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Monthly fee (Rs)" required><input type="number" name="monthly_fee" min={0} step={1} required defaultValue={0} /></Field>
        <Field label="Admission fee (Rs)" required><input type="number" name="admission_fee" min={0} step={1} required defaultValue={0} /></Field></div></ActionForm></section>}
    </>
  );
}

function SeeStudents({ show, href, children }: { show: boolean; href: string; children: ReactNode }) {
  return show ? <Link href={href}>{children}</Link> : <span>{children}</span>;
}
