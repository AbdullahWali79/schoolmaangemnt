import { can, isSuper, type Access } from "./access";

type Item = [href: string, label: string, access?: Access[] | "super"];
const GROUPS: [string, Item[]][] = [
  ["Dashboard", [["/", "Dashboard"]]],
  ["Students", [["/admissions", "All students", ["students", "fees"]], ["/admissions/new", "New admission", ["students"]], ["/families", "Families", ["students", "fees"]], ["/classes", "Classes and sections", ["classes"]]]],
  ["Fees", [["/fees", "Receive and add fees", ["fees"]], ["/fees/slips", "Print fee slips", ["fees"]], ["/reports/students", "Paid and pending list", ["fees"]], ["/reports/received", "Payments received", ["fees"]], ["/yearly-charges", "Yearly charges", ["fees"]]]],
  ["Teachers", [["/teachers", "All teachers", ["teachers", "salaries"]], ["/teachers/attendance", "Attendance", ["teachers"]], ["/teachers/salaries", "Salaries", ["salaries"]]]],
  ["Settings", [["/settings", "Settings"], ["/admins", "Admins and access", "super"]]],
];
export type MenuGroup = { label: string; items: { href: string; label: string }[] };

/** Only what this user may open. Every page checks again on the server. */
export const menuFor = (user: { role: string; access: string[] }): MenuGroup[] => GROUPS
  .map(([label, items]) => ({ label, items: items.filter(([, , need]) => !need || (need === "super" ? isSuper(user) : can(user, ...need))).map(([href, name]) => ({ href, label: name })) }))
  .filter((group) => group.items.length > 0);
