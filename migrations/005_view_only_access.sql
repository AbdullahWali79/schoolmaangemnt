-- 'fees' lets an admin view and edit, 'fees:view' only view. Admins added so far keep full access to their areas.
ALTER TABLE users DROP CONSTRAINT users_access_check;
ALTER TABLE users ADD CONSTRAINT users_access_check CHECK (access <@ ARRAY[
  'students', 'fees', 'teachers', 'salaries', 'classes',
  'students:view', 'fees:view', 'teachers:view', 'salaries:view', 'classes:view']);
