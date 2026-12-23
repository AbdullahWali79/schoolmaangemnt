import "server-only";
import type { Db } from "./db";
import { monthName, sessionOf, today } from "./format";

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

/** The part of a plan's total that falls on installment i. Rupees that do not divide evenly go on the first. */
const PART = "(p.total / p.installments + CASE WHEN i = 1 THEN p.total % p.installments ELSE 0 END)";
const DUE = "(p.start_date + make_interval(months => i - 1))::date";
const TITLE = "p.title || ' ' || p.session || CASE WHEN p.installments > 1 THEN ' (' || i || ' of ' || p.installments || ')' ELSE '' END";

/** Puts every installment due up to the end of the month on active students' accounts. */
export async function billInstallments(db: Db, month: string, studentIds?: number[]) {
  const result = await db.query(
    `INSERT INTO charges (family_id, student_id, kind, ref, plan_id, installment, title, gross, due_date)
     SELECT s.family_id, s.id, 'yearly', p.id || ':' || i, p.id, i, ${TITLE}, ${PART}, ${DUE}
     FROM yearly_plans p JOIN students s ON s.id = p.student_id AND s.status = 'active'
     CROSS JOIN LATERAL generate_series(1, p.installments) AS i
     WHERE ${DUE} < ($1 || '-01')::date + interval '1 month' AND ${PART} > 0 AND ($2::int[] IS NULL OR s.id = ANY($2))
     ON CONFLICT (student_id, kind, ref) DO NOTHING`,
    [month, studentIds ?? null],
  );
  return result.rowCount ?? 0;
}

/** Gives active students a plan for the session's yearly charges and bills what is already due. */
export async function billYear(db: Db, session: string, month: string, studentIds?: number[]) {
  const plans = await db.query(
    `INSERT INTO yearly_plans (student_id, yearly_charge_id, session, title, total, installments, start_date)
     SELECT s.id, y.id, y.session, y.title, y.amount, y.installments, GREATEST(y.due_date, s.admission_date)
     FROM yearly_charges y JOIN students s ON s.class_id = y.class_id AND s.status = 'active'
     WHERE y.session = $1 AND ($2::int[] IS NULL OR s.id = ANY($2))
     ON CONFLICT (student_id, session, title) DO NOTHING`,
    [session, studentIds ?? null],
  );
  await billInstallments(db, month, studentIds);
  return plans.rowCount ?? 0;
}

/**
 * Brings installments already on accounts in line with changed plans. Payments are not touched:
 * they are spread over whatever the family owes, so the balance corrects itself. Waived ones stay waived.
 */
export async function rebillPlans(db: Db, planIds: number[], month: string) {
  // A month billed in advance stays billed.
  const reach = `GREATEST(($2 || '-01')::date, (SELECT date_trunc('month', max(due_date))::date FROM charges WHERE plan_id = p.id))`;
  const { rows } = await db.query(`SELECT p.id, to_char(${reach}, 'YYYY-MM') AS month FROM yearly_plans p WHERE p.id = ANY($1)`, [planIds, month]);
  const ids = rows.map((r) => r.id), months = rows.map((r) => r.month);
  const wanted = `yearly_plans p JOIN unnest($1::int[], $2::text[]) AS r(id, month) ON r.id = p.id
     CROSS JOIN LATERAL generate_series(1, p.installments) AS i`;
  const inReach = `${DUE} < (r.month || '-01')::date + interval '1 month' AND ${PART} > 0`;
  await db.query(
    `DELETE FROM charges ch WHERE ch.plan_id = ANY($1::int[])
       AND NOT EXISTS (SELECT 1 FROM ${wanted} WHERE p.id = ch.plan_id AND i = ch.installment AND ${inReach})`, [ids, months]);
  await db.query(
    `INSERT INTO charges (family_id, student_id, kind, ref, plan_id, installment, title, gross, due_date)
     SELECT s.family_id, s.id, 'yearly', p.id || ':' || i, p.id, i, ${TITLE}, ${PART}, ${DUE}
     FROM ${wanted} JOIN students s ON s.id = p.student_id
     WHERE ${inReach} AND (s.status = 'active' OR EXISTS (SELECT 1 FROM charges c WHERE c.plan_id = p.id AND c.installment = i))
     ON CONFLICT (student_id, kind, ref) DO UPDATE SET title = EXCLUDED.title, gross = EXCLUDED.gross, due_date = EXCLUDED.due_date`, [ids, months]);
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
  const month = date.slice(0, 7), now = today().slice(0, 7);
  if (what.year) await billYear(db, sessionOf(date), month > now ? month : now, ids);
}
