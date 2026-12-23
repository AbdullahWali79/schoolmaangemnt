export type PdfImage = { jpeg: Uint8Array<ArrayBuffer>; pixelWidth: number; pixelHeight: number; x: number; y: number; width: number; height: number };

/** A PDF of Letter pages holding JPEG pictures. Positions are in inches from the top left corner. */
export function imagesToPdf(pages: PdfImage[][]) {
  const parts: BlobPart[] = [], offsets: number[] = [];
  let size = 0;
  const put = (part: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof part === "string" ? new TextEncoder().encode(part) : part;
    parts.push(bytes);
    size += bytes.length;
  };
  const object = (id: number, dict: string, data?: string | Uint8Array<ArrayBuffer>) => {
    offsets[id] = size;
    put(`${id} 0 obj\n${dict}\n`);
    if (data) { put("stream\n"); put(data); put("\nendstream\n"); }
    put("endobj\n");
  };
  const pt = (inches: number) => (inches * 72).toFixed(2);

  put("%PDF-1.4\n");
  let next = 3;
  const kids: number[] = [];
  for (const images of pages) {
    const page = next++, content = next++;
    kids.push(page);
    const ids = images.map((image) => {
      const id = next++;
      object(id, `<< /Type /XObject /Subtype /Image /Width ${image.pixelWidth} /Height ${image.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.jpeg.length} >>`, image.jpeg);
      return id;
    });
    const draw = images.map((m, i) => `q ${pt(m.width)} 0 0 ${pt(m.height)} ${pt(m.x)} ${pt(11 - m.y - m.height)} cm /I${ids[i]} Do Q`).join("\n");
    object(content, `<< /Length ${draw.length} >>`, draw);
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${content} 0 R /Resources << /XObject << ${ids.map((id) => `/I${id} ${id} 0 R`).join(" ")} >> >> >>`);
  }
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] >>`);
  const start = size;
  put(`xref\n0 ${next}\n0000000000 65535 f \n${Array.from({ length: next - 1 }, (_, i) => `${String(offsets[i + 1]).padStart(10, "0")} 00000 n \n`).join("")}`);
  put(`trailer\n<< /Size ${next} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
