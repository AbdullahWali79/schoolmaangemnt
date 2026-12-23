import "server-only";
import type { Db } from "./db";
import { monthName, sessionOf } from "./format";

/** Adds the month's fee for active students. Students already billed are skipped. */
export async function billMonth(db: Db, month: string, studentIds?: number[]) {
  const result = await db.query(
    `INSERT INTO charges (family_id, student_id, kind, ref, title, gross, concession, due_date)
     SELECT s.family_id, s.id, 'monthly', $1, $2, c.monthly_fee, LEAST(s.monthly_concession, c.monthly_fee),
            GREATEST(($1 || '-10')::date, s.admission_date)
     FROM students s JOIN classes c ON c.id = s.class_id
     WHERE s.status = 'active' AND c.monthly_fee > 0
       AND s.admission_date < ($1 || '-01')::date + interval '1 month'
       AND ($3::int[] IS NULL OR s.id = ANY($3))
     ON CONFLICT (student_id, kind, ref) DO NOTHING`,
    [month, `Monthly fee ${monthName(month)}`, studentIds ?? null],
  );
  return result.rowCount ?? 0;
}

/** Adds a session's yearly charges for active students. Students already billed are skipped. */
export async function billYear(db: Db, session: string, studentIds?: number[]) {
  const result = await db.query(
    `INSERT INTO charges (family_id, student_id, kind, ref, yearly_charge_id, title, gross, due_date)
     SELECT s.family_id, s.id, 'yearly', y.session || ':' || y.title, y.id, y.title || ' ' || y.session, y.amount,
            GREATEST(y.due_date, s.admission_date)
     FROM yearly_charges y JOIN students s ON s.class_id = y.class_id AND s.status = 'active'
     WHERE y.session = $1 AND ($2::int[] IS NULL OR s.id = ANY($2))
     ON CONFLICT (student_id, kind, ref) DO NOTHING`,
    [session, studentIds ?? null],
  );
  return result.rowCount ?? 0;
}

export async function billAdmission(db: Db, studentIds: number[], date: string) {
  await db.query(
    `INSERT INTO charges (family_id, student_id, kind, ref, title, gross, due_date)
     SELECT s.family_id, s.id, 'admission', 'admission', 'Admission fee', c.admission_fee, $2::date
     FROM students s JOIN classes c ON c.id = s.class_id
     WHERE s.id = ANY($1) AND c.admission_fee > 0
     ON CONFLICT (student_id, kind, ref) DO NOTHING`,
    [studentIds, date],
  );
}

export async function billNewStudents(db: Db, ids: number[], date: string, what: { admission: boolean; month: boolean; year: boolean }) {
  if (what.admission) await billAdmission(db, ids, date);
  if (what.month) await billMonth(db, date.slice(0, 7), ids);
  if (what.year) await billYear(db, sessionOf(date), ids);
}
