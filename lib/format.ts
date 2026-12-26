export const SCHOOL = "The National Standard School";
export const CITY = "Vehari";

export const rs = (n: number) => `Rs ${n.toLocaleString("en-PK")}`;
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const admissionNo = (id: number) => `NSS-${String(id).padStart(4, "0")}`;
export const familyNo = (id: number) => `F-${String(id).padStart(4, "0")}`;
export const receiptNo = (id: number) => `R-${String(id).padStart(5, "0")}`;
export const staffNo = (id: number) => `E-${String(id).padStart(4, "0")}`;
export const slipNo = (id: number) => `S-${String(id).padStart(5, "0")}`;

/** Today in Pakistan as YYYY-MM-DD, wherever the server runs. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

export function showDate(iso: string | null | undefined) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

export function monthName(ym: string) {
  return new Date(`${ym}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** School year runs April to March: 2026-12-23 is in "2026-27". */
export function sessionOf(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
