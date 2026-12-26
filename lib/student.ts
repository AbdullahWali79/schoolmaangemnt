import "server-only";
import { one } from "./db";
import { toId } from "./family";
import { photoVersion } from "./photo";

export const getStudent = (id: string) => one(
  `SELECT f.*, s.*, c.name AS class_name, c.monthly_fee, ${photoVersion("student", "s.id")} FROM students s
   JOIN classes c ON c.id = s.class_id JOIN families f ON f.id = s.family_id WHERE s.id = $1`, [toId(id)]);
