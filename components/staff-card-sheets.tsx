"use client";

import { useEffect, useState } from "react";
import { CARD, CARD_PIXELS, cardPlace, CARDS_PER_PAGE, drawCard, type CardPerson } from "@/lib/card-image";
import { count } from "@/lib/format";
import { imagesToPdf } from "@/lib/pdf";
import { canvasBlob, save } from "@/lib/slip-image";

type Side = { url: string; blob: Blob };
type Made = { front: Side; back: Side };

/** Everybody's card on Letter pages, six to a page, to print or save as one PDF. */
export function StaffCardSheets({ people }: { people: CardPerson[] }) {
  const [made, setMade] = useState<Made[]>([]);
  const [backs, setBacks] = useState(false);
  const [error, setError] = useState("");
  const key = JSON.stringify(people); // the page sends new objects each time, even when nothing changed

  useEffect(() => {
    let current = true;
    const done: Made[] = [], urls: string[] = [];
    const side = async (canvas: HTMLCanvasElement) => {
      const blob = await canvasBlob(canvas, "image/jpeg"), url = URL.createObjectURL(blob);
      urls.push(url);
      return { blob, url };
    };
    const clear = () => urls.forEach((url) => URL.revokeObjectURL(url));
    setMade([]);
    setError("");
    (async () => {
      for (const person of JSON.parse(key) as CardPerson[]) {
        const card = await drawCard(person);
        done.push({ front: await side(card.front), back: await side(card.back) });
        if (!current) return clear();
        setMade([...done]);
      }
    })().catch(() => { if (current) setError("The cards could not be made. Check the internet and reload the page."); });
    return () => { current = false; clear(); };
  }, [key]);

  const ready = made.length === people.length;
  const sheets = Array.from({ length: Math.ceil(people.length / CARDS_PER_PAGE) }, (_, p) => p * CARDS_PER_PAGE)
    .flatMap((first) => (backs ? [false, true] : [false]).map((back) => ({
      back, first,
      cards: made.slice(first, first + CARDS_PER_PAGE).map((m, i) => ({ ...(back ? m.back : m.front), ...cardPlace(i, back) })),
    })));

  async function downloadPdf() {
    setError("");
    try {
      const pages = await Promise.all(sheets.map((sheet) => Promise.all(sheet.cards.map(async ({ blob, x, y }) => ({
        jpeg: new Uint8Array(await blob.arrayBuffer()), pixelWidth: CARD_PIXELS.width, pixelHeight: CARD_PIXELS.height, x, y, ...CARD,
      })))));
      save(imagesToPdf(pages), "staff-id-cards.pdf");
    } catch {
      setError("The PDF could not be made. Try again.");
    }
  }

  if (people.length === 0) return <p className="panel">No teachers or staff yet.</p>;
  return (
    <>
      <style>{"@page { size: 8.5in 11in; margin: 0; }"}</style>
      <div className="actions no-print slip-actions">
        <button type="button" className="button" disabled={!ready} onClick={downloadPdf}>Download PDF</button>
        <button type="button" className="button secondary" disabled={!ready} onClick={() => window.print()}>Print</button>
        <select aria-label="Sides" value={backs ? "both" : "front"} onChange={(e) => setBacks(e.target.value === "both")}><option value="front">Front only</option><option value="both">Front and back</option></select>
        <span role="status" className={error ? "error" : "muted"}>{error || (ready ? `${count(people.length, "card", "cards")}, ${count(sheets.length, "Letter page", "Letter pages")}` : `Preparing ${made.length} of ${people.length}…`)}</span>
      </div>
      <p className="muted no-print">Print in colour at Actual size (100%), then cut along the green edges. {backs && "For both sides, turn the paper on the long edge."}</p>
      {sheets.map((sheet) => (
        <div className="letter" key={`${sheet.first}-${sheet.back}`}>
          {sheet.cards.map((card, i) => <img key={card.url} src={card.url} alt={`${sheet.back ? "Back" : "Front"} of the card of ${people[sheet.first + i]?.name}`}
            style={{ left: `${(card.x / 8.5) * 100}%`, top: `${(card.y / 11) * 100}%`, width: `${(CARD.width / 8.5) * 100}%`, height: `${(CARD.height / 11) * 100}%` }} />)}
        </div>
      ))}
    </>
  );
}
