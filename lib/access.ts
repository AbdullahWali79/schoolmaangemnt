export const ACCESS = {
  students: ["Students and families", "New admissions, student and family records"],
  fees: ["Fees", "Receive payments, add, waive or delete fees, concessions, yearly charges, slips"],
  teachers: ["Teachers and attendance", "Teacher records, class assignments, daily attendance"],
  salaries: ["Salaries", "Teacher pay, bonus, deductions, advances and slips"],
  classes: ["Classes", "Add or delete classes and sections, set class fees"],
  expenses: ["Expenses", "Daily school expenses, such as bills, books and syllabus, and their categories"],
} as const;
export type Access = keyof typeof ACCESS;
export const ACCESS_KEYS = Object.keys(ACCESS) as Access[];

type Who = { role: string; access: string[] };
export const isSuper = (user: Who) => user.role === "superadmin";

/** True when the user may at least view any one of these. "fees" is view and edit, "fees:view" is view only. */
export const can = (user: Who, ...any: Access[]) => isSuper(user) || any.some((a) => user.access.includes(a) || user.access.includes(`${a}:view`));

/** True when the user may change things there. */
export const canEdit = (user: Who, area: Access) => isSuper(user) || user.access.includes(area);
