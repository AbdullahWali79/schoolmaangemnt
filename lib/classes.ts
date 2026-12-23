import "server-only";
import type { ClassRow } from "@/components/fields";
import { rows } from "./db";

export const getClasses = () => rows<ClassRow>(
  `SELECT c.id, c.name, c.monthly_fee, c.admission_fee,
     COALESCE((SELECT array_agg(s.name ORDER BY s.name) FROM sections s WHERE s.class_id = c.id), '{}') AS sections
   FROM classes c ORDER BY c.sort_order`);
