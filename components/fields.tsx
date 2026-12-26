import type { ComponentProps, ReactNode } from "react";
import { ClassSection } from "./class-section";
import { PhotoField } from "./photo-field";

export function Field({ label, urdu, required, wide, children }: { label: string; urdu?: string; required?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? "field wide" : "field"}>
      <span className="label"><span>{label}{required && <b aria-hidden="true"> *</b>}</span>{urdu && <span className="urdu" lang="ur" dir="rtl">{urdu}</span>}</span>
      {children}
    </label>
  );
}

type Values = Record<string, any>;
type Bind = (name: string) => Record<string, unknown>;

/** Plain form: start from saved values. The admission form passes its own bind to control the inputs. */
export const defaults = (values: Values): Bind => (name) => ({ name, defaultValue: values[name] ?? "" });

export function FamilyInputs({ bind }: { bind: Bind }) {
  return (
    <div className="grid">
      <Field label="Father's name" urdu="والد کا نام" required><input {...bind("father_name")} required maxLength={120} /></Field>
      <Field label="Father's CNIC" urdu="والد کا شناختی کارڈ نمبر" required><input {...bind("father_cnic")} required inputMode="numeric" placeholder="36603-1234567-1" /></Field>
      <Field label="Father's mobile" urdu="والد کا موبائل نمبر"><input {...bind("father_phone")} inputMode="tel" /></Field>
      <Field label="WhatsApp number" urdu="واٹس ایپ نمبر" required><input {...bind("whatsapp")} required inputMode="tel" placeholder="0300-1234567" /></Field>
      <Field label="Father's occupation" urdu="والد کا پیشہ"><input {...bind("father_occupation")} /></Field>
      <Field label="Caste" urdu="قوم"><input {...bind("caste")} /></Field>
      <Field label="Mother's name" urdu="والدہ کا نام"><input {...bind("mother_name")} /></Field>
      <Field label="Guardian's name (if not father)" urdu="سرپرست کا نام"><input {...bind("guardian_name")} /></Field>
      <Field label="Guardian's relation" urdu="سرپرست سے رشتہ"><input {...bind("guardian_relation")} /></Field>
      <Field label="Guardian's mobile" urdu="سرپرست کا موبائل نمبر"><input {...bind("guardian_phone")} inputMode="tel" /></Field>
      <Field label="Home address" urdu="گھر کا پتہ" required wide><textarea {...bind("address")} required rows={2} maxLength={400} /></Field>
    </div>
  );
}

export type ClassRow = { id: number; name: string; monthly_fee: number; admission_fee: number; sections: string[] };

export function StudentInputs({ bind, classes, fees, photo }: { fees: boolean; photo: ComponentProps<typeof PhotoField>; bind: Bind; classes: ClassRow[] }) {
  return (
    <div className="grid">
      <Field label="Student's name" urdu="طالب علم کا نام" required><input {...bind("name")} required maxLength={120} /></Field>
      <Field label="Boy or girl" urdu="جنس" required>
        <select {...bind("gender")} required><option value="">Choose</option><option value="Male">Boy</option><option value="Female">Girl</option></select>
      </Field>
      <Field label="Date of birth" urdu="تاریخ پیدائش" required><input type="date" {...bind("dob")} required /></Field>
      <Field label="B-Form number" urdu="ب فارم نمبر"><input {...bind("b_form")} inputMode="numeric" placeholder="36603-1234567-1" /></Field>
      <ClassSection classes={classes} classInput={bind("class_id")} sectionInput={bind("section")} />
      <Field label="Religion" urdu="مذہب" required><input {...bind("religion")} required /></Field>
      <Field label="Previous school" urdu="سابقہ سکول"><input {...bind("previous_school")} /></Field>
      <Field label="Previous class" urdu="سابقہ جماعت"><input {...bind("previous_class")} /></Field>
      {fees && <Field label="Monthly concession (Rs)" urdu="ماہانہ فیس میں رعایت"><input type="number" min={0} step={1} {...bind("monthly_concession")} /></Field>}
      <Field label="Illness or allergy" urdu="بیماری یا الرجی" wide><input {...bind("medical_notes")} /></Field>
      <PhotoField {...photo} />
    </div>
  );
}
