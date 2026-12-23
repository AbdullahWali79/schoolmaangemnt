export const ACCESS = {
  students: ["Students and families", "New admissions, student and family records"],
  fees: ["Fees", "Receive payments, add, waive or delete fees, concessions, yearly charges, slips"],
  teachers: ["Teachers and attendance", "Teacher records, class assignments, daily attendance"],
  salaries: ["Salaries", "Teacher pay, bonus, deductions, advances and slips"],
  classes: ["Classes", "Add or delete classes and sections, set class fees"],
} as const;
export type Access = keyof typeof ACCESS;
export const ACCESS_KEYS = Object.keys(ACCESS) as Access[];

type Who = { role: string; access: string[] };
export const isSuper = (user: Who) => user.role === "superadmin";

/** True when the user has any one of these. The superadmin always has all of them. */
export const can = (user: Who, ...any: Access[]) => isSuper(user) || any.some((a) => user.access.includes(a));
