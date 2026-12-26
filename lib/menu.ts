import { can, canEdit, isSuper, type Access } from "./access";

type Who = { role: string; access: string[] };
type Item = [href: string, label: string, allowed?: (user: Who) => boolean];
const view = (...any: Access[]) => (user: Who) => can(user, ...any);
const edit = (area: Access) => (user: Who) => canEdit(user, area);
const GROUPS: [string, Item[]][] = [
  ["Dashboard", [["/", "Dashboard"]]],
  ["Students", [["/admissions", "All students", view("students", "fees")], ["/admissions/new", "New admission", edit("students")], ["/families", "Families", view("students", "fees")], ["/classes", "Classes and sections", view("classes")]]],
  ["Fees", [["/fees", "Fees and dues", view("fees")], ["/fees/slips", "Print fee slips", view("fees")], ["/reports/students", "Paid and pending list", view("fees")], ["/reports/received", "Payments received", view("fees")], ["/yearly-charges", "Yearly charges", view("fees")]]],
  ["Teachers", [["/teachers", "Teachers and staff", view("teachers", "salaries")], ["/teachers/attendance", "Attendance", view("teachers")], ["/teachers/salaries", "Salaries", view("salaries")], ["/teachers/cards", "Print ID cards", view("teachers", "salaries")]]],
  ["Expenses", [["/expenses", "Daily expenses", view("expenses")], ["/expenses/categories", "Expense categories", edit("expenses")]]],
  ["Settings", [["/settings", "Settings"], ["/admins", "Admins and access", isSuper]]],
];
export type MenuGroup = { label: string; items: { href: string; label: string }[] };

/** Only what this user may open. Every page checks again on the server. */
export const menuFor = (user: Who): MenuGroup[] => GROUPS
  .map(([label, items]) => ({ label, items: items.filter(([, , allowed]) => !allowed || allowed(user)).map(([href, name]) => ({ href, label: name })) }))
  .filter((group) => group.items.length > 0);
