import "server-only";
import { one, rows } from "./db";
import { settle, type Charge } from "./ledger";

export async function familyLedger(id: number) {
  const [family, children, charges, payments, plans] = await Promise.all([
    one("SELECT * FROM families WHERE id = $1", [id]),
    rows(`SELECT s.*, c.name AS class_name, c.monthly_fee FROM students s JOIN classes c ON c.id = s.class_id
          WHERE s.family_id = $1 ORDER BY s.status, c.sort_order DESC, s.id`, [id]),
    rows<Charge>(`SELECT ch.id, ch.student_id, s.name AS student_name, c.name AS class_name, ch.kind, ch.title, ch.gross,
                    ch.concession, ch.amount, ch.due_date, ch.waived_at IS NOT NULL AS waived
                  FROM charges ch JOIN students s ON s.id = ch.student_id JOIN classes c ON c.id = s.class_id
                  WHERE ch.family_id = $1 ORDER BY ch.due_date, ch.id`, [id]),
    rows("SELECT * FROM payments WHERE family_id = $1 ORDER BY paid_on DESC, id DESC", [id]),
    rows(`SELECT p.*, s.name AS student_name, y.amount AS class_amount, count(ch.id) AS billed_parts, COALESCE(sum(ch.gross), 0)::int AS billed
          FROM yearly_plans p JOIN students s ON s.id = p.student_id JOIN yearly_charges y ON y.id = p.yearly_charge_id
          LEFT JOIN charges ch ON ch.plan_id = p.id WHERE s.family_id = $1
          GROUP BY p.id, s.id, y.id ORDER BY p.session DESC, p.title, s.id`, [id]),
  ]);
  if (!family) return undefined;
  const paid = payments.filter((p) => !p.cancelled_at).reduce((sum, p) => sum + p.amount, 0);
  return { family, children, payments, plans, ...settle(charges, paid) };
}

/** Route ids come from the URL, so anything that is not a plain id becomes 0 and finds nothing. */
export const toId = (value: string) => (/^\d{1,9}$/.test(value) ? Number(value) : 0);

/** The digits of a search that looks like a phone number or CNIC, typed with or without dashes. */
export const phoneOrCnic = (search: string) => (/^[\d\s-]{4,}$/.test(search) ? search.replace(/\D/g, "") : "");
