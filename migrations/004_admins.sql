-- The superadmin adds admins and chooses what each may use. The list matches lib/access.ts.
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('superadmin', 'admin'));
ALTER TABLE users ADD COLUMN access text[] NOT NULL DEFAULT '{}'
  CHECK (access <@ ARRAY['students', 'fees', 'teachers', 'salaries', 'classes']);
ALTER TABLE users ADD COLUMN active boolean NOT NULL DEFAULT true;
