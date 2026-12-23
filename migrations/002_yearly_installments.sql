-- due_date is the first installment; the rest fall due one month apart.
ALTER TABLE yearly_charges ADD COLUMN installments integer NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 12);

-- One yearly charge for one student. custom = the office changed it for this child, so class-wide edits skip it.
CREATE TABLE yearly_plans (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id   integer NOT NULL REFERENCES students(id),
  yearly_charge_id integer NOT NULL REFERENCES yearly_charges(id),
  session      text NOT NULL,
  title        text NOT NULL,
  total        integer NOT NULL CHECK (total > 0),
  installments integer NOT NULL CHECK (installments BETWEEN 1 AND 12),
  start_date   date NOT NULL,
  custom       boolean NOT NULL DEFAULT false,
  UNIQUE (student_id, session, title)
);
CREATE INDEX yearly_plans_charge ON yearly_plans (yearly_charge_id);

ALTER TABLE charges ADD COLUMN plan_id integer REFERENCES yearly_plans(id), ADD COLUMN installment integer;
CREATE INDEX charges_plan ON charges (plan_id);

-- Yearly charges billed before this change become one-installment plans.
INSERT INTO yearly_plans (student_id, yearly_charge_id, session, title, total, installments, start_date)
SELECT ch.student_id, y.id, y.session, y.title, ch.gross, 1, ch.due_date
FROM charges ch JOIN yearly_charges y ON y.id = ch.yearly_charge_id WHERE ch.kind = 'yearly';
UPDATE charges ch SET plan_id = p.id, installment = 1, ref = p.id || ':1'
FROM yearly_plans p WHERE ch.kind = 'yearly' AND p.student_id = ch.student_id AND p.yearly_charge_id = ch.yearly_charge_id;
ALTER TABLE charges DROP COLUMN yearly_charge_id;
