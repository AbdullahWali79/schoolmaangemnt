import { z } from "zod";
import { isPhoto } from "./photo";

export const digits = (v: unknown) => (typeof v === "string" ? v.replace(/\D/g, "") : v);
const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
export const text = (label: string, max = 120) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
export const optional = (max = 200) => z.preprocess(blankToNull, z.string().trim().max(max, "Text is too long").nullable().default(null));

export const idCard = (label: string) =>
  z.string({ error: `${label} is required` }).regex(/^\d{13}$/, `${label} must have 13 digits`)
    .transform((d) => `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`);
export const phone = (label: string) =>
  z.string({ error: `${label} is required` }).regex(/^0\d{9,10}$/, `${label} must look like 0300-1234567`);
/** A mobile, because a landline has no WhatsApp. */
export const whatsapp = z.preprocess(digits, z.string({ error: "WhatsApp number is required" }).min(1, "WhatsApp number is required")
  .regex(/^03\d{9}$/, "WhatsApp number must look like 0300-1234567"));

export const cnic = z.preprocess(digits, idCard("Father's CNIC"));
export const isoDate = z.iso.date("Choose a valid date");
export const rupees = z.coerce.number("Enter an amount in rupees").int("Use whole rupees").min(0, "Amount cannot be negative").max(10_000_000, "Amount is too large");
export const id = z.coerce.number().int().positive();
export const photo = z.string().default("").refine(isPhoto, "The picture could not be read. Choose it again.");
export const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "Choose a month");
export const session = z.string().regex(/^20\d{2}-\d{2}$/, "Choose a session")
  .refine((s) => (Number(s.slice(2, 4)) + 1) % 100 === Number(s.slice(5)), "Choose a session");

export const familySchema = z.object({
  father_name: text("Father's name"),
  father_cnic: cnic,
  father_phone: z.preprocess((v) => digits(v) || null, phone("Father's mobile").nullable()),
  whatsapp,
  father_occupation: optional(),
  mother_name: optional(),
  guardian_name: optional(),
  guardian_relation: optional(),
  guardian_phone: z.preprocess((v) => digits(v) || null, phone("Guardian's mobile").nullable()),
  caste: optional(),
  address: text("Address", 400),
});

export const studentSchema = z.object({
  name: text("Student's name"),
  gender: z.enum(["Male", "Female"], "Choose boy or girl"),
  dob: isoDate,
  b_form: z.preprocess((v) => digits(v) || null, idCard("B-Form number").nullable()),
  religion: text("Religion", 40),
  class_id: z.coerce.number("Choose a class").int().positive("Choose a class"),
  section: z.preprocess((v) => (typeof v === "string" ? v.trim().toUpperCase() || null : v), z.string().max(20).nullable().default(null)),
  previous_school: optional(),
  previous_class: optional(40),
  medical_notes: optional(400),
  monthly_concession: rupees,
  photo,
});

export const familyFields = ["father_name", "father_cnic", "father_phone", "whatsapp", "father_occupation", "mother_name",
  "guardian_name", "guardian_relation", "guardian_phone", "caste", "address"] as const;
export const studentFields = ["name", "gender", "dob", "b_form", "religion", "class_id", "section", "previous_school",
  "previous_class", "medical_notes", "monthly_concession"] as const;

export const firstError = (error: z.ZodError) => error.issues[0]?.message ?? "Please check the form";
