import { CITY, count, familyNo, rs, SCHOOL, showDate } from "./format";

export type FamilySlip = { id: number; father_name: string; phone: string; due: number; students: { name: string; class_name: string; due: number }[] };

/** Where the six slips sit on a Letter page, in inches. */
const MARGIN = 0.4, GAP = 0.2;
export const PER_PAGE = 6;
export const SLIP = { width: (8.5 - 2 * MARGIN - GAP) / 2, height: (11 - 2 * MARGIN - 2 * GAP) / 3 };
export const slipPlace = (i: number) => ({ x: MARGIN + (i % 2) * (SLIP.width + GAP), y: MARGIN + Math.floor(i / 2) * (SLIP.height + GAP) });

/** 320 dots per inch: sharp on paper and on a phone. */
export const PIXELS = { width: SLIP.width * 320, height: Math.round(SLIP.height * 320) };

/** Loads the site's fonts for drawing and gives the canvas font list. Names can be in English or Urdu. */
export async function slipFonts() {
  const style = getComputedStyle(document.documentElement);
  const fonts = `${style.getPropertyValue("--latin")}, ${style.getPropertyValue("--urdu")}, sans-serif`;
  await Promise.all([document.fonts.load(`400 40px ${fonts}`, "Aا"), document.fonts.load(`700 40px ${fonts}`, "Aا")]).catch(() => {});
  return fonts;
}

/** Writes one line. Shrinks long text to fit, then cuts it as a last resort. */
export const textWriter = (c: CanvasRenderingContext2D, fonts: string) =>
  (value: string, x: number, y: number, size: number, max: number, { bold = false, color = "#1d2a26", align = "left" as CanvasTextAlign } = {}) => {
    let shown = value;
    const font = (px: number) => { c.font = `${bold ? 700 : 400} ${px}px ${fonts}`; };
    font(size);
    const wide = c.measureText(shown).width;
    if (wide > max) font(size * Math.max(0.65, max / wide));
    while (shown.length > 1 && c.measureText(shown).width > max) shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(shown, x, y);
  };

/** The one drawing used for the preview, the print, the PDF and the WhatsApp picture. */
export function drawSlip(canvas: HTMLCanvasElement, family: FamilySlip, date: string, fonts: string) {
  const { width: W, height: H } = PIXELS;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const left = 50, right = W - 50;

  const text = textWriter(c, fonts);
  const rule = (y: number, thick: number, color: string) => { c.fillStyle = color; c.fillRect(left, y, right - left, thick); };

  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "#1f4a3d";
  c.lineWidth = 4;
  c.strokeRect(2, 2, W - 4, H - 4);

  text(SCHOOL, left, 72, 54, 800, { bold: true, color: "#1f4a3d" });
  text(`${CITY}. Fee slip`, left, 128, 36, 700, { color: "#5a6863" });
  text(showDate(date), right, 72, 38, 280, { align: "right" });
  text(familyNo(family.id), right, 128, 38, 280, { bold: true, align: "right" });
  rule(168, 4, "#1f4a3d");

  text(family.father_name, left, 228, 60, right - left - 270, { bold: true });
  text(count(family.students.length, "child", "children"), right, 228, 38, 250, { color: "#5a6863", align: "right" });

  const top = 340, bottom = H - 165, classX = left + 560;
  text("Student", left, 304, 34, 500, { color: "#5a6863" });
  text("Class", classX, 304, 34, 260, { color: "#5a6863" });
  text("Pending", right, 304, 34, 260, { color: "#5a6863", align: "right" });
  rule(332, 2, "#9aa8a1");
  const row = Math.min(88, (bottom - top) / family.students.length), size = Math.min(44, row * 0.62);
  family.students.forEach((s, i) => {
    const y = top + row * (i + 0.5);
    text(s.name, left, y, size, 530);
    text(s.class_name, classX, y, size, 280);
    text(rs(s.due), right, y, size, 240, { align: "right" });
    if (i < family.students.length - 1) rule(top + row * (i + 1), 1, "#cfd8d2");
  });

  c.fillStyle = "#e6eee9";
  c.fillRect(4, H - 140, W - 8, 136);
  text("Total fees pending", left, H - 72, 46, 560, { bold: true });
  text(rs(family.due), right, H - 72, 70, 500, { bold: true, color: "#1f4a3d", align: "right" });
}

/** Downloads a file made in the browser. */
export function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const canvasBlob = (canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg") =>
  new Promise<Blob>((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("No picture"))), type, 0.92));
