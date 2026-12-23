"use client";

import { useEffect, useRef, useState } from "react";
import { familyNo, rs } from "@/lib/format";
import { imagesToPdf, type PdfImage } from "@/lib/pdf";
import { canvasBlob, drawSlip, PER_PAGE, PIXELS, SLIP, slipFonts, slipPlace, type FamilySlip } from "@/lib/slip-image";
import { whatsappUrl } from "@/lib/whatsapp";

type Picture = { url: string; blob: Blob };

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Lets the browser paint and take clicks between pictures. */
const breathe = () => new Promise((done) => setTimeout(done));

/** Letter pages of six family slips, to print, save as PDF, or send one by one on WhatsApp. */
export function FeeSlips({ families, date }: { families: FamilySlip[]; date: string }) {
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [making, setMaking] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let current = true;
    const made: Picture[] = [];
    (async () => {
      const fonts = await slipFonts(), canvas = document.createElement("canvas");
      for (const family of families) {
        if (!current) return;
        drawSlip(canvas, family, date, fonts);
        const blob = await canvasBlob(canvas, "image/png");
        if (!current) return;
        made.push({ blob, url: URL.createObjectURL(blob) });
        if (made.length % PER_PAGE === 0) { setPictures([...made]); await breathe(); }
      }
      setPictures([...made]);
    })().catch(() => { if (current) setError("The slips could not be drawn. Reload the page."); });
    return () => { current = false; made.forEach((p) => URL.revokeObjectURL(p.url)); };
  }, [families, date]);

  const ready = pictures.length === families.length;
  const pages = Array.from({ length: Math.ceil(families.length / PER_PAGE) }, (_, p) => families.slice(p * PER_PAGE, (p + 1) * PER_PAGE));

  async function downloadPdf() {
    setMaking(true);
    setError("");
    try {
      const fonts = await slipFonts(), canvas = document.createElement("canvas");
      const sheets: PdfImage[][] = [];
      for (const page of pages) {
        const sheet: PdfImage[] = [];
        for (const [i, family] of page.entries()) {
          drawSlip(canvas, family, date, fonts);
          const jpeg = new Uint8Array(await (await canvasBlob(canvas, "image/jpeg")).arrayBuffer());
          sheet.push({ jpeg, pixelWidth: PIXELS.width, pixelHeight: PIXELS.height, ...slipPlace(i), ...SLIP });
        }
        sheets.push(sheet);
        await breathe();
      }
      save(imagesToPdf(sheets), `fee-slips-${date}.pdf`);
    } catch {
      setError("The PDF could not be made. Try again, or choose fewer families.");
    } finally {
      setMaking(false);
    }
  }

  const family = open === null ? undefined : families[open], picture = open === null ? undefined : pictures[open];
  const chat = family && whatsappUrl(family.phone, "");
  const fileName = family ? `${familyNo(family.id)}-fees-${date}.png` : "";

  async function send() {
    if (!picture) return;
    const file = new File([picture.blob], fileName, { type: "image/png" });
    // Phones hand the picture to WhatsApp directly. A computer cannot, so it is copied for pasting in the chat.
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setNote("Sharing did not work. Use Save image, then attach it in WhatsApp.");
      }
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": picture.blob })]);
      setNote(chat ? "Picture copied. In the WhatsApp chat press Ctrl+V, then send." : "Picture copied. This family has no WhatsApp number, so open a chat yourself and press Ctrl+V.");
      if (chat) window.open(chat, "_blank", "noopener");
    } catch {
      setNote("The picture could not be copied. Use Save image, then attach it in WhatsApp.");
    }
  }

  if (families.length === 0) return <p className="panel">No family matches. Change the filter above.</p>;
  return (
    <>
      <style>{"@page { size: 8.5in 11in; margin: 0; }"}</style>
      <div className="actions no-print slip-actions">
        <button type="button" className="button" disabled={!ready} onClick={() => window.print()}>Print</button>
        <button type="button" className="button" disabled={!ready || making} onClick={downloadPdf}>{making ? "Making PDF…" : "Download PDF"}</button>
        <span role="status" className={error ? "error" : "muted"}>{error || (ready ? "Tap a slip to send it on WhatsApp." : `Preparing ${pictures.length} of ${families.length}…`)}</span>
      </div>
      {pages.map((page, p) => (
        <div className="letter" key={p}>
          {page.map((f, i) => {
            const n = p * PER_PAGE + i, at = slipPlace(i);
            return (
              <button type="button" key={f.id} disabled={!pictures[n]} aria-label={`Open slip of ${f.father_name}, ${rs(f.due)}`}
                onClick={() => { setOpen(n); setNote(""); dialog.current?.showModal(); }}
                style={{ left: `${(at.x / 8.5) * 100}%`, top: `${(at.y / 11) * 100}%`, width: `${(SLIP.width / 8.5) * 100}%`, height: `${(SLIP.height / 11) * 100}%` }}>
                {pictures[n] && <img src={pictures[n].url} alt="" />}
              </button>
            );
          })}
        </div>
      ))}
      <dialog ref={dialog} className="slip-view no-print" aria-label="Fee slip" onClose={() => setOpen(null)}>
        {family && picture && <>
          <img src={picture.url} alt={`Fee slip of ${family.father_name}. ${family.students.map((s) => `${s.name}, ${s.class_name}, ${rs(s.due)}`).join(". ")}. Total pending ${rs(family.due)}`} />
          <div className="actions">
            <button type="button" className="button" onClick={send}>Send on WhatsApp</button>
            <button type="button" className="button secondary" onClick={() => save(picture.blob, fileName)}>Save image</button>
            <button type="button" className="button secondary" onClick={() => dialog.current?.close()}>Close</button>
          </div>
          <p role="status" className="muted">{note || `WhatsApp number: ${family.phone}`} {note && chat && <a href={chat} target="_blank" rel="noreferrer">Open chat</a>}</p>
        </>}
      </dialog>
    </>
  );
}
