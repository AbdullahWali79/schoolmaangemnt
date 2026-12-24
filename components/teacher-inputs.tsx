import { Field } from "./fields";

export function TeacherInputs({ value = {}, pay }: { value?: Record<string, any>; pay: boolean }) {
  const v = (name: string) => ({ name, defaultValue: value[name] ?? "" });
  return (
    <div className="grid">
      <Field label="Teacher's name" urdu="استاد کا نام" required><input {...v("name")} required maxLength={120} /></Field>
      <Field label="Father's or husband's name" urdu="والد / شوہر کا نام" required><input {...v("father_name")} required maxLength={120} /></Field>
      <Field label="CNIC or B-Form number" urdu="شناختی کارڈ / ب فارم نمبر"><input {...v("cnic")} inputMode="numeric" placeholder="36603-1234567-1" /></Field>
      <Field label="WhatsApp number" urdu="واٹس ایپ نمبر" required><input {...v("phone")} required inputMode="tel" placeholder="0300-1234567" /></Field>
      <Field label="Designation" urdu="عہدہ"><input {...v("designation")} placeholder="Teacher, Principal, Qari" /></Field>
      <Field label="Qualification" urdu="تعلیم"><input {...v("qualification")} placeholder="B.Ed, M.A" /></Field>
      <Field label="Joining date" urdu="تاریخ تقرری"><input type="date" {...v("joining_date")} /></Field>
      {pay && <Field label="Monthly salary (Rs)" urdu="ماہانہ تنخواہ"><input type="number" min={0} step={1} {...v("monthly_salary")} /></Field>}
      <Field label="Address" urdu="پتہ" wide><textarea {...v("address")} rows={2} maxLength={400} /></Field>
    </div>
  );
}
