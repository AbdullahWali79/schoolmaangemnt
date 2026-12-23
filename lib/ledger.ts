export type Charge = {
  id: number; student_id: number; student_name: string; class_name: string; kind: string; title: string;
  gross: number; concession: number; amount: number; due_date: string; waived: boolean;
};

/** Spreads the family's payments over its charges, oldest first. Anything left over is advance. */
export function settle<T extends { amount: number; waived: boolean }>(charges: T[], paid: number) {
  let left = paid;
  const lines = charges.map((c) => {
    if (c.waived) return { ...c, remaining: 0 };
    const used = Math.min(left, c.amount);
    left -= used;
    return { ...c, remaining: c.amount - used };
  });
  return { lines, advance: left, due: lines.reduce((sum, l) => sum + l.remaining, 0) };
}
