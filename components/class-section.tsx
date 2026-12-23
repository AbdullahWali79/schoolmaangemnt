"use client";

import { useState } from "react";
import { Field } from "./fields";

type Input = { name?: string; value?: string; defaultValue?: string | number; onChange?: (e: { target: { value: string } }) => void };

/** Class and section together: the sections offered are those of the chosen class. */
export function ClassSection({ classes, classInput, sectionInput, wholeClass = "No section" }: {
  classes: { id: number; name: string; sections: string[] }[]; classInput: Input; sectionInput: Input; wholeClass?: string;
}) {
  const [ownClass, setClassId] = useState(String(classInput.defaultValue ?? ""));
  const [ownSection, setSection] = useState(String(sectionInput.defaultValue ?? ""));
  // A form that keeps the values itself (admission) always wins over the local copy.
  const classId = classInput.value ?? ownClass, section = sectionInput.value ?? ownSection;
  const sections = classes.find((c) => String(c.id) === classId)?.sections ?? [];
  const pickSection = (value: string) => { setSection(value); sectionInput.onChange?.({ target: { value } }); };
  return (
    <>
      <Field label="Class" urdu="جماعت" required>
        <select name={classInput.name} required value={classId} onChange={(e) => { setClassId(e.target.value); classInput.onChange?.({ target: { value: e.target.value } }); pickSection(""); }}>
          <option value="">Choose</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Section" urdu="سیکشن">
        <select name={sectionInput.name} value={section} onChange={(e) => pickSection(e.target.value)} disabled={sections.length === 0}>
          <option value="">{sections.length ? wholeClass : "This class has no sections"}</option>{sections.map((n) => <option key={n}>{n}</option>)}
        </select>
      </Field>
    </>
  );
}
