-- Only a teacher's name is needed. Some have no CNIC or mobile to give, and a missing joining date counts as already joined.
ALTER TABLE teachers
  ALTER COLUMN cnic DROP NOT NULL,
  ALTER COLUMN phone DROP NOT NULL,
  ALTER COLUMN joining_date DROP NOT NULL;
