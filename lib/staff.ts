import type { CardPerson } from "./card-image";
import { photoUrl } from "./photo";

type Person = { designation: string | null; classes: string | null };

const PRINCIPAL = /\bprin/i; // the start is enough, so a typing mistake later in the word still counts
const DEPUTY = /\b(vice|deputy|assistant|asst)\b/i;
const TEACHES = /\b(tea|tutor|lectur|instruct|head\s*(master|mistress)|qari|hafiz|ustad|ustaz|ustani|mu.?allim)/i;

/** The heading a person is listed under. Anyone with a class, or with no designation yet, is a teacher. */
function groupOf({ designation, classes }: Person) {
  if (designation && PRINCIPAL.test(designation)) return DEPUTY.test(designation) ? "Vice principal" : "Principal";
  return !designation || classes || TEACHES.test(designation) ? "Teachers" : "Other staff";
}

/** Principal first, then teachers, then other staff. Each group keeps the order it came in. */
export const groupStaff = <T extends Person>(people: T[]) => ["Principal", "Vice principal", "Teachers", "Other staff"]
  .map((label) => ({ label, people: people.filter((p) => groupOf(p) === label) }))
  .filter((group) => group.people.length > 0);

/** Only what is printed on the ID card is sent to the browser. */
export const cardPerson = (t: any, classes: string | null = t.classes): CardPerson => ({
  id: t.id, name: t.name, designation: t.designation, father_name: t.father_name, qualification: t.qualification,
  joining_date: t.joining_date, classes, photo: photoUrl("teacher", t.id, t.photo),
});
