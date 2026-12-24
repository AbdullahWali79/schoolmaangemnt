-- What the school itself spends. Teacher salaries stay in salary_payments.
CREATE TABLE expense_categories (
  id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  urdu text
);
CREATE UNIQUE INDEX expense_categories_name ON expense_categories (lower(name));
INSERT INTO expense_categories (name, urdu) VALUES
  ('Books and syllabus', 'کتابیں اور سلیبس'),
  ('Copies, stationery and printing', 'کاپیاں، سٹیشنری اور پرنٹنگ'),
  ('Electricity bill', 'بجلی کا بل'),
  ('Gas bill or cylinder', 'گیس کا بل یا سلنڈر'),
  ('Water', 'پانی'),
  ('Internet and phone', 'انٹرنیٹ اور فون'),
  ('Building rent', 'عمارت کا کرایہ'),
  ('Generator, UPS and solar', 'جنریٹر، یو پی ایس اور سولر'),
  ('Repair and maintenance', 'مرمت'),
  ('Furniture', 'فرنیچر'),
  ('Cleaning', 'صفائی کا سامان'),
  ('Aya, guard and sweeper wages', 'آیا، چوکیدار اور خاکروب کی تنخواہ'),
  ('Tea and guests', 'چائے اور مہمان نوازی'),
  ('Petrol and transport', 'پٹرول اور کرایہ'),
  ('Exams and result cards', 'امتحانات اور رزلٹ کارڈ'),
  ('Functions and prizes', 'تقریبات اور انعامات'),
  ('Registration and government fees', 'رجسٹریشن اور سرکاری فیس'),
  ('Sadqa and help for needy children', 'صدقہ اور مستحق بچوں کی مدد'),
  ('Other', 'دیگر');

CREATE TABLE expenses (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_id integer NOT NULL REFERENCES expense_categories(id),
  title       text NOT NULL,
  amount      integer NOT NULL CHECK (amount > 0),
  spent_on    date NOT NULL,
  method      text NOT NULL CHECK (method IN ('Cash', 'Bank', 'JazzCash', 'Easypaisa')),
  paid_to     text,
  bill_no     text,
  request_key uuid NOT NULL UNIQUE,
  added_by    integer NOT NULL REFERENCES users(id),
  changed_by  integer REFERENCES users(id),
  cancelled_at  timestamptz,
  cancel_reason text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX expenses_spent_on ON expenses (spent_on);
CREATE INDEX expenses_category ON expenses (category_id);

ALTER TABLE users DROP CONSTRAINT users_access_check;
ALTER TABLE users ADD CONSTRAINT users_access_check CHECK (access <@ ARRAY[
  'students', 'fees', 'teachers', 'salaries', 'classes', 'expenses',
  'students:view', 'fees:view', 'teachers:view', 'salaries:view', 'classes:view', 'expenses:view']);
