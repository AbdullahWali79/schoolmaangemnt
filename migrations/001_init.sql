CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  name          text NOT NULL,
  role          text NOT NULL DEFAULT 'superadmin' CHECK (role IN ('superadmin')),
  password_hash text NOT NULL,
  must_change_password boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE login_failures (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL,
  ip    text NOT NULL,
  at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_failures_email_at ON login_failures (email, at);

CREATE TABLE classes (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          text NOT NULL UNIQUE,
  sort_order    integer NOT NULL UNIQUE,
  monthly_fee   integer NOT NULL DEFAULT 0 CHECK (monthly_fee >= 0),
  admission_fee integer NOT NULL DEFAULT 0 CHECK (admission_fee >= 0)
);
INSERT INTO classes (name, sort_order) VALUES
  ('Playgroup', 1), ('Nursery', 2), ('Prep', 3),
  ('Class 1', 4), ('Class 2', 5), ('Class 3', 6), ('Class 4', 7),
  ('Class 5', 8), ('Class 6', 9), ('Class 7', 10), ('Class 8', 11);

-- One row per household. Every student must belong to one.
CREATE TABLE families (
  id                integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  father_name       text NOT NULL,
  father_cnic       text NOT NULL UNIQUE CHECK (father_cnic ~ '^\d{5}-\d{7}-\d$'),
  father_phone      text NOT NULL,
  whatsapp          text,
  father_occupation text,
  mother_name       text,
  guardian_name     text,
  guardian_relation text,
  guardian_phone    text,
  caste             text,
  address           text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE students (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family_id       integer NOT NULL REFERENCES families(id),
  class_id        integer NOT NULL REFERENCES classes(id),
  name            text NOT NULL,
  gender          text NOT NULL CHECK (gender IN ('Male', 'Female')),
  dob             date NOT NULL,
  b_form          text UNIQUE CHECK (b_form ~ '^\d{5}-\d{7}-\d$'),
  religion        text NOT NULL DEFAULT 'Islam',
  section         text,
  previous_school text,
  previous_class  text,
  medical_notes   text,
  admission_date  date NOT NULL,
  monthly_concession integer NOT NULL DEFAULT 0 CHECK (monthly_concession >= 0),
  status          text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'left')),
  left_on         date,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX students_family ON students (family_id);
CREATE INDEX students_class ON students (class_id) WHERE status = 'active';

-- Yearly charge definitions, one row per class.
CREATE TABLE yearly_charges (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session  text NOT NULL CHECK (session ~ '^\d{4}-\d{2}$'),
  title    text NOT NULL,
  class_id integer NOT NULL REFERENCES classes(id),
  amount   integer NOT NULL CHECK (amount > 0),
  due_date date NOT NULL,
  UNIQUE (session, title, class_id)
);

-- What families owe. ref stops the same fee being billed twice, even after a waiver.
CREATE TABLE charges (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family_id  integer NOT NULL REFERENCES families(id),
  student_id integer NOT NULL REFERENCES students(id),
  kind       text NOT NULL CHECK (kind IN ('monthly', 'yearly', 'admission', 'other')),
  ref        text NOT NULL,
  yearly_charge_id integer REFERENCES yearly_charges(id),
  title      text NOT NULL,
  gross      integer NOT NULL CHECK (gross >= 0),
  concession integer NOT NULL DEFAULT 0 CHECK (concession >= 0 AND concession <= gross),
  amount     integer GENERATED ALWAYS AS (gross - concession) STORED,
  due_date   date NOT NULL,
  waived_at  timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, kind, ref)
);
CREATE INDEX charges_family ON charges (family_id);

-- Payments belong to the family, so one receipt covers all the children.
CREATE TABLE payments (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  family_id   integer NOT NULL REFERENCES families(id),
  amount      integer NOT NULL CHECK (amount > 0),
  method      text NOT NULL CHECK (method IN ('Cash', 'Bank', 'JazzCash', 'Easypaisa')),
  paid_on     date NOT NULL,
  note        text,
  request_key uuid NOT NULL UNIQUE,
  received_by integer NOT NULL REFERENCES users(id),
  cancelled_at  timestamptz,
  cancel_reason text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_family ON payments (family_id);
CREATE INDEX payments_paid_on ON payments (paid_on);

CREATE VIEW family_balances AS
SELECT f.id AS family_id,
  COALESCE((SELECT sum(amount) FROM charges  WHERE family_id = f.id AND waived_at IS NULL), 0)::int AS billed,
  COALESCE((SELECT sum(amount) FROM payments WHERE family_id = f.id AND cancelled_at IS NULL), 0)::int AS paid
FROM families f;
