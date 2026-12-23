import "server-only";
import { rows } from "./db";

/**
 * One row per student with what was billed and what is still due. Same rule as lib/ledger.ts:
 * a family's payments clear its oldest charges first, so the dues here add up to the family balances.
 */
const STUDENT_FEES = `
  SELECT s.id, s.name, s.status, s.family_id, s.class_id, s.section, s.gender, COALESCE(d.billed, 0) AS billed, COALESCE(d.due, 0) AS due
  FROM students s LEFT JOIN (
    SELECT student_id, sum(amount) AS billed, sum(remaining) AS due FROM (
      SELECT ch.student_id, ch.amount, LEAST(ch.amount, GREATEST(0,
        sum(ch.amount) OVER (PARTITION BY ch.family_id ORDER BY ch.due_date, ch.id) - COALESCE(p.paid, 0))) AS remaining
      FROM charges ch LEFT JOIN (SELECT family_id, sum(amount) AS paid FROM payments WHERE cancelled_at IS NULL GROUP BY family_id) p
        ON p.family_id = ch.family_id
      WHERE ch.waived_at IS NULL) x
    GROUP BY student_id) d ON d.student_id = s.id`;

export type ClassFees = { id: number; name: string; students: number; boys: number; girls: number; paid: number; pending: number; unbilled: number; due: number };

/** Counts are of students studying now, except pending, which also has those who left with dues. */
export const feesByClass = () => rows<ClassFees>(
  `SELECT c.id, c.name,
     count(f.id) FILTER (WHERE f.status = 'active') AS students,
     count(f.id) FILTER (WHERE f.status = 'active' AND f.gender = 'Male') AS boys,
     count(f.id) FILTER (WHERE f.status = 'active' AND f.gender = 'Female') AS girls,
     count(f.id) FILTER (WHERE f.status = 'active' AND f.billed > 0 AND f.due = 0) AS paid,
     count(f.id) FILTER (WHERE f.due > 0) AS pending,
     count(f.id) FILTER (WHERE f.status = 'active' AND f.billed = 0) AS unbilled,
     COALESCE(sum(f.due), 0)::int AS due
   FROM classes c LEFT JOIN (${STUDENT_FEES}) f ON f.class_id = c.id GROUP BY c.id ORDER BY c.sort_order`);

export const FEE_FILTERS = { all: "All students", pending: "Fees pending", paid: "Fees cleared", unbilled: "No fee added yet" } as const;
export type FeeFilter = keyof typeof FEE_FILTERS;

const WHERE: Record<FeeFilter, string> = {
  all: "f.status = 'active'",
  pending: "f.due > 0",
  paid: "f.status = 'active' AND f.billed > 0 AND f.due = 0",
  unbilled: "f.status = 'active' AND f.billed = 0",
};

export const studentFees = (filter: FeeFilter, classId: number, section = "") => rows(
  `SELECT f.id, f.name, f.status, f.family_id, f.billed::int, f.due::int, concat_ws(' ', c.name, f.section) AS class_name,
     fa.father_name, fa.father_phone, fa.whatsapp, b.billed - b.paid AS family_due,
     (SELECT string_agg(k.name, ', ' ORDER BY k.id) FROM students k WHERE k.family_id = fa.id AND k.status = 'active') AS children
   FROM (${STUDENT_FEES}) f JOIN classes c ON c.id = f.class_id JOIN families fa ON fa.id = f.family_id JOIN family_balances b ON b.family_id = fa.id
   WHERE ${WHERE[filter]} AND ($1 = 0 OR f.class_id = $1) AND ($2 = '' OR f.section = $2)
   ORDER BY c.sort_order, f.section, f.name`, [classId, section]);

/** The classes a teacher looks after, with their students and fees. */
export const teacherClasses = (teacherId: number) => rows(
  `SELECT tc.id, tc.class_id, tc.section, tc.subject, tc.incharge, c.name AS class_name,
     count(f.id) FILTER (WHERE f.status = 'active') AS students,
     count(f.id) FILTER (WHERE f.due > 0) AS pending, COALESCE(sum(f.due), 0)::int AS due
   FROM teacher_classes tc JOIN classes c ON c.id = tc.class_id
   LEFT JOIN (${STUDENT_FEES}) f ON f.class_id = tc.class_id AND (tc.section IS NULL OR f.section = tc.section)
   WHERE tc.teacher_id = $1 GROUP BY tc.id, c.id ORDER BY c.sort_order, tc.section NULLS FIRST, tc.subject`, [teacherId]);
