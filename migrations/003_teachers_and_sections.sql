CREATE TABLE sections (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  class_id integer NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name     text NOT NULL,
  UNIQUE (class_id, name)
);

-- Sections typed by hand so far become real ones. A student without a section is still fine.
UPDATE students SET section = NULLIF(upper(trim(section)), '') WHERE section IS NOT NULL;
INSERT INTO sections (class_id, name) SELECT DISTINCT class_id, section FROM students WHERE section IS NOT NULL;
ALTER TABLE students ADD CONSTRAINT students_section_fkey
  FOREIGN KEY (class_id, section) REFERENCES sections (class_id, name) ON UPDATE CASCADE;

CREATE TABLE teachers (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           text NOT NULL,
  father_name    text,
  cnic           text NOT NULL UNIQUE CHECK (cnic ~ '^\d{5}-\d{7}-\d$'),
  phone          text NOT NULL,
  designation    text,
  qualification  text,
  address        text,
  joining_date   date NOT NULL,
  monthly_salary integer NOT NULL CHECK (monthly_salary >= 0),
  status         text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left')),
  left_on        date,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- section NULL = the whole class.
CREATE TABLE teacher_classes (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id integer NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  class_id   integer NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  section    text,
  subject    text,
  incharge   boolean NOT NULL DEFAULT false,
  FOREIGN KEY (class_id, section) REFERENCES sections (class_id, name) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE UNIQUE INDEX teacher_classes_once ON teacher_classes (teacher_id, class_id, COALESCE(section, ''), COALESCE(subject, ''));
CREATE UNIQUE INDEX teacher_classes_one_incharge ON teacher_classes (class_id, COALESCE(section, '')) WHERE incharge;

CREATE TABLE teacher_attendance (
  teacher_id integer NOT NULL REFERENCES teachers(id),
  day        date NOT NULL,
  status     text NOT NULL CHECK (status IN ('Present', 'Absent', 'Leave', 'Half day')),
  PRIMARY KEY (teacher_id, day)
);

-- What the school owes a teacher for a month. Payments are per teacher, so an advance is settled by later months.
CREATE TABLE salaries (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id integer NOT NULL REFERENCES teachers(id),
  month      text NOT NULL CHECK (month ~ '^\d{4}-\d{2}$'),
  base       integer NOT NULL CHECK (base >= 0),
  bonus      integer NOT NULL DEFAULT 0 CHECK (bonus >= 0),
  deduction  integer NOT NULL DEFAULT 0 CHECK (deduction >= 0),
  note       text,
  net        integer GENERATED ALWAYS AS (base + bonus - deduction) STORED CHECK (base + bonus >= deduction),
  UNIQUE (teacher_id, month)
);

CREATE TABLE salary_payments (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id  integer NOT NULL REFERENCES teachers(id),
  amount      integer NOT NULL CHECK (amount > 0),
  method      text NOT NULL CHECK (method IN ('Cash', 'Bank', 'JazzCash', 'Easypaisa')),
  paid_on     date NOT NULL,
  note        text,
  request_key uuid NOT NULL UNIQUE,
  paid_by     integer NOT NULL REFERENCES users(id),
  cancelled_at  timestamptz,
  cancel_reason text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX salary_payments_teacher ON salary_payments (teacher_id);

CREATE VIEW teacher_balances AS
SELECT t.id AS teacher_id,
  COALESCE((SELECT sum(net) FROM salaries WHERE teacher_id = t.id), 0)::int AS earned,
  COALESCE((SELECT sum(amount) FROM salary_payments WHERE teacher_id = t.id AND cancelled_at IS NULL), 0)::int AS paid
FROM teachers t;
