import { can, isSuper, type Access } from "./access";

type Item = [href: string, label: string, access?: Access[] | "super"];
const PAGES: Item[] = [["/", "Dashboard"], ["/admissions", "Students", ["students", "fees"]], ["/families", "Families", ["students", "fees"]], ["/fees", "Fees", ["fees"]], ["/teachers", "Teachers", ["teachers", "salaries"]]];
/** On a phone these sit behind "More". */
const MORE: Item[] = [["/classes", "Classes", ["classes"]], ["/yearly-charges", "Yearly charges", ["fees"]], ["/admins", "Admins", "super"], ["/settings", "Settings"]];

/** Only what this user may open. Every page checks again on the server. */
export function menuFor(user: { role: string; access: string[] }) {
  const allowed = (items: Item[]) => items.filter(([, , need]) => !need || (need === "super" ? isSuper(user) : can(user, ...need))).map(([href, label]) => [href, label] as const);
  return { pages: allowed(PAGES), more: allowed(MORE) };
}
