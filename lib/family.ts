import "server-only";
import { one, rows } from "./db";
import { settle, type Charge } from "./ledger";

export async function familyLedger(id: number) {
  const [family, children, charges, payments] = await Promise.all([
    one("SELECT * FROM families WHERE id = $1", [id]),
    rows(`SELECT s.*, c.name AS class_name, c.monthly_fee FROM students s JOIN classes c ON c.id = s.class_id
          WHERE s.family_id = $1 ORDER BY s.status, c.sort_order DESC, s.id`, [id]),
    rows<Charge>(`SELECT ch.id, ch.student_id, s.name AS student_name, c.name AS class_name, ch.kind, ch.title, ch.gross,
                    ch.concession, ch.amount, ch.due_date, ch.waived_at IS NOT NULL AS waived
                  FROM charges ch JOIN students s ON s.id = ch.student_id JOIN classes c ON c.id = s.class_id
                  WHERE ch.family_id = $1 ORDER BY ch.due_date, ch.id`, [id]),
    rows("SELECT * FROM payments WHERE family_id = $1 ORDER BY paid_on DESC, id DESC", [id]),
  ]);
  if (!family) return undefined;
  const paid = payments.filter((p) => !p.cancelled_at).reduce((sum, p) => sum + p.amount, 0);
  return { family, children, payments, ...settle(charges, paid) };
}

/** Route ids come from the URL, so anything that is not a plain id becomes 0 and finds nothing. */
export const toId = (value: string) => (/^\d{1,9}$/.test(value) ? Number(value) : 0);

/** The digits of a search that looks like a phone number or CNIC, typed with or without dashes. */
export const phoneOrCnic = (search: string) => (/^[\d\s-]{4,}$/.test(search) ? search.replace(/\D/g, "") : "");
