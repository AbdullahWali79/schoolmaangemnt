import { CITY, SCHOOL, showDate, staffNo } from "./format";
import { slipFonts, textWriter } from "./slip-image";

export type CardPerson = {
  id: number; name: string; designation: string | null; father_name: string | null; qualification: string | null;
  joining_date: string | null; classes: string | null; photo?: string;
};

/** Upright bank card size in inches, so it fits the plastic holders sold for neck straps. 400 dots per inch. */
export const CARD = { width: 2.125, height: 3.375 };
export const CARD_PIXELS = { width: 850, height: 1350 };

const GREEN = "#1f4a3d", GOLD = "#e8c25a", CHALK = "#f4efd9", MUTED = "#5a6863";
const W = CARD_PIXELS.width, H = CARD_PIXELS.height, MID = W / 2, MAX = W - 100;

async function loadPhoto(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

function start() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, W, H);
  return { canvas, c };
}

/** Green edge to cut along, and the place to punch a hole when no plastic holder is used. */
function finish(c: CanvasRenderingContext2D) {
  c.strokeStyle = GREEN;
  c.lineWidth = 6;
  c.strokeRect(3, 3, W - 6, H - 6);
  c.beginPath();
  c.roundRect(MID - 85, 36, 170, 44, 22);
  c.strokeStyle = CHALK;
  c.lineWidth = 3;
  c.stroke();
}

/** Two lines of about the same length when one is not enough. */
function wrap(c: CanvasRenderingContext2D, fonts: string, value: string, size: number, bold: boolean) {
  c.font = `${bold ? 700 : 400} ${size}px ${fonts}`;
  const words = value.split(/\s+/);
  if (words.length < 2 || c.measureText(value).width <= MAX) return [value];
  const widest = (lines: string[]) => Math.max(...lines.map((line) => c.measureText(line).width));
  return words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")])
    .reduce((best, lines) => (widest(lines) < widest(best) ? lines : best));
}

function drawFront(person: CardPerson, photo: HTMLImageElement | undefined, fonts: string) {
  const { canvas, c } = start(), text = textWriter(c, fonts);
  c.fillStyle = GREEN;
  c.fillRect(0, 0, W, 460);
  c.fillStyle = GOLD;
  c.fillRect(0, 460, W, 10);
  text(SCHOOL, MID, 140, 60, MAX, { bold: true, color: "#fff", align: "center" });
  text(CITY, MID, 200, 40, MAX, { color: CHALK, align: "center" });

  const x = MID - 200, y = 255;
  c.fillStyle = "#fff";
  c.fillRect(x - 12, y - 12, 424, 504);
  if (photo) c.drawImage(photo, x, y, 400, 480);
  else {
    c.fillStyle = "#e6eee9";
    c.fillRect(x, y, 400, 480);
    text("Paste photo here", MID, y + 240, 40, 360, { color: MUTED, align: "center" });
  }
  c.strokeStyle = GREEN;
  c.lineWidth = 4;
  c.strokeRect(x - 12, y - 12, 424, 504);

  const block = (value: string | null, size: number, step: number, bold: boolean, color: string) =>
    (value ? wrap(c, fonts, value, size, bold) : []).map((line) => ({ line, size, step, bold, color }));
  const lines = [...block(person.name, 76, 82, true, "#1d2a26"), ...block(person.designation || "Teacher", 52, 66, true, GREEN), ...block(person.classes, 44, 54, false, MUTED)];
  const top = y + 492, bottom = H - 130; // the lines sit in the middle of the space under the photo
  let at = (top + bottom - lines.reduce((sum, l) => sum + l.step, 0)) / 2;
  for (const { line, size, step, bold, color } of lines) {
    text(line, MID, at + step / 2, size, MAX, { bold, color, align: "center" });
    at += step;
  }

  c.fillStyle = GREEN;
  c.fillRect(0, H - 130, W, 130);
  text(`Card no. ${staffNo(person.id)}`, MID, H - 65, 48, MAX, { bold: true, color: "#fff", align: "center" });
  finish(c);
  return canvas;
}

/** CNIC, phone and address stay off the card, because everybody can read it. */
function drawBack(person: CardPerson, fonts: string) {
  const { canvas, c } = start(), text = textWriter(c, fonts);
  c.fillStyle = GREEN;
  c.fillRect(0, 0, W, 240);
  c.fillStyle = GOLD;
  c.fillRect(0, 240, W, 10);
  text(SCHOOL, MID, 140, 60, MAX, { bold: true, color: "#fff", align: "center" });
  text(CITY, MID, 200, 40, MAX, { color: CHALK, align: "center" });

  const facts = [["Name", person.name], ["Father or husband", person.father_name], ["Qualification", person.qualification], ["Joined", showDate(person.joining_date)], ["Card no.", staffNo(person.id)]];
  let y = 310;
  for (const [label, value] of facts) {
    if (!value) continue;
    text(label!, 50, y, 34, MAX, { color: MUTED });
    text(value, 50, y + 46, 48, MAX, { bold: true });
    y += 118;
  }

  c.fillStyle = GREEN;
  c.fillRect(MID - 220, 1020, 440, 3);
  text("Principal's signature", MID, 1052, 36, MAX, { color: MUTED, align: "center" });
  c.fillStyle = "#e6eee9";
  c.fillRect(0, 1100, W, H - 1100);
  text("If found, please return this card to the school.", MID, 1160, 38, MAX, { align: "center" });
  c.direction = "rtl";
  text("یہ کارڈ ملے تو براہِ کرم سکول میں واپس کر دیں۔", MID, 1255, 38, MAX, { align: "center" });
  c.direction = "ltr";
  finish(c);
  return canvas;
}

/** The one drawing used for the preview, the PDF and the picture. */
export async function drawCard(person: CardPerson) {
  const [fonts, photo] = await Promise.all([slipFonts(), person.photo ? loadPhoto(person.photo) : undefined]);
  return { front: drawFront(person, photo, fonts), back: drawBack(person, fonts) };
}
