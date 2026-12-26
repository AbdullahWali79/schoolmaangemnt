-- One small optional picture each. Kept apart from the records so that lists never load them.
CREATE TABLE student_photos (
  student_id integer PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  image      bytea NOT NULL CHECK (octet_length(image) <= 100000),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE teacher_photos (
  teacher_id integer PRIMARY KEY REFERENCES teachers(id) ON DELETE CASCADE,
  image      bytea NOT NULL CHECK (octet_length(image) <= 100000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
