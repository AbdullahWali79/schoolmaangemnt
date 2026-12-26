import Link from "next/link";
import { StaffCardSheets } from "@/components/staff-card-sheets";
import { requireAccess } from "@/lib/auth";
import { rows } from "@/lib/db";
import { photoVersion } from "@/lib/photo";
import { cardPerson, groupStaff } from "@/lib/staff";

export default async function StaffCards() {
  await requireAccess("teachers", "salaries");
  const teachers = await rows(
    `SELECT t.id, t.name, t.designation, t.father_name, t.qualification, t.joining_date, ${photoVersion("teacher", "t.id")},
       (SELECT string_agg(DISTINCT concat_ws(' ', c.name, tc.section), ', ') FROM teacher_classes tc JOIN classes c ON c.id = tc.class_id WHERE tc.teacher_id = t.id) AS classes
     FROM teachers t WHERE t.status = 'active' ORDER BY t.name`);
  return (
    <>
      <p className="no-print"><Link href="/teachers">Teachers and staff</Link></p>
      <div className="head no-print"><h1>ID cards</h1></div>
      <StaffCardSheets people={groupStaff(teachers).flatMap((group) => group.people.map((t) => cardPerson(t)))} />
    </>
  );
}
