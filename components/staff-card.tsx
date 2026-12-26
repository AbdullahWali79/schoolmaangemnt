"use client";

import { useEffect, useRef, useState } from "react";
import { CARD, CARD_PIXELS, drawCard, type CardPerson } from "@/lib/card-image";
import { staffNo } from "@/lib/format";
import { imagesToPdf } from "@/lib/pdf";
import { canvasBlob, save } from "@/lib/slip-image";

const FAILED = "The card could not be made. Check the internet and try again.";
const fileName = (person: CardPerson) => `${staffNo(person.id)}-${person.name.trim().replace(/[\s\\/:*?"<>|]+/g, "-")}-card`;

/** Front and back side by side in their true size on a Letter page. */
async function savePdf(person: CardPerson) {
  const { front, back } = await drawCard(person);
  const gap = 0.25, left = (8.5 - 2 * CARD.width - gap) / 2;
  const sides = await Promise.all([front, back].map(async (canvas, i) => ({
    jpeg: new Uint8Array(await (await canvasBlob(canvas, "image/jpeg")).arrayBuffer()),
    pixelWidth: CARD_PIXELS.width, pixelHeight: CARD_PIXELS.height, x: left + i * (CARD.width + gap), y: 0.75, ...CARD,
  })));
  save(imagesToPdf([sides]), `${fileName(person)}.pdf`);
}

/** One picture with both sides, for a print shop or WhatsApp. */
async function savePicture(person: CardPerson) {
  const { front, back } = await drawCard(person), gap = 50;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_PIXELS.width * 2 + gap;
  canvas.height = CARD_PIXELS.height;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(front, 0, 0);
  c.drawImage(back, CARD_PIXELS.width + gap, 0);
  save(await canvasBlob(canvas, "image/png"), `${fileName(person)}.png`);
}

function useSaving() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await work(); } catch { setError(FAILED); } finally { setBusy(false); }
  }
  return { busy, error, run };
}

/** Both sides of the card with the download buttons. */
export function StaffCardPanel({ person, onClose }: { person: CardPerson; onClose?: () => void }) {
  const [sides, setSides] = useState<string[]>();
  const [failed, setFailed] = useState(false);
  const { busy, error, run } = useSaving();
  const key = JSON.stringify(person); // the page sends a new object each time, even when nothing changed

  useEffect(() => {
    let current = true;
    setFailed(false);
    drawCard(JSON.parse(key)).then(({ front, back }) => { if (current) setSides([front.toDataURL(), back.toDataURL()]); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [key]);

  return (
    <>
      {sides && <div className="id-card"><img src={sides[0]} alt={`Front of the card of ${person.name}`} /><img src={sides[1]} alt={`Back of the card of ${person.name}`} /></div>}
      <div className="actions">
        <button type="button" className="button" disabled={busy || !sides} onClick={() => run(() => savePdf(person))}>Download card</button>
        <button type="button" className="button secondary" disabled={busy || !sides} onClick={() => run(() => savePicture(person))}>Save as picture</button>
        {onClose && <button type="button" className="button secondary" onClick={onClose}>Close</button>}
      </div>
      <p role="status" className={failed || error ? "error" : "muted"}>{failed ? FAILED : error || (sides ? "Print in colour at Actual size (100%), then cut along the green edge." : "Preparing the card…")}</p>
    </>
  );
}

/** Preview and Download for one row of the list. */
export function StaffCardButtons({ person }: { person: CardPerson }) {
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useSaving();
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <div className="card-buttons">
        <button type="button" className="button secondary small" aria-label={`Preview card of ${person.name}`} onClick={() => { setOpen(true); dialog.current?.showModal(); }}>Preview</button>
        <button type="button" className="button small" aria-label={`Download card of ${person.name}`} disabled={busy} onClick={() => run(() => savePdf(person))}>Download</button>
      </div>
      {error && <span role="alert" className="error">{error}</span>}
      <dialog ref={dialog} className="slip-view card-view" aria-label={`Card of ${person.name}`} onClose={() => setOpen(false)}>
        {open && <StaffCardPanel person={person} onClose={() => dialog.current?.close()} />}
      </dialog>
    </>
  );
}
