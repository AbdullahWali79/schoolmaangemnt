import { CITY, rs, SCHOOL } from "./format";

/** 03001234567 becomes a WhatsApp chat link. Landlines have no WhatsApp, so they give nothing. */
export function whatsappUrl(phone: string, text: string) {
  return /^03\d{9}$/.test(phone) ? `https://wa.me/92${phone.slice(1)}?text=${encodeURIComponent(text)}` : undefined;
}

export function duesMessage({ father, children, due }: { father: string; children: string | null; due: number }) {
  return [
    "السلام علیکم",
    `محترم ${father} صاحب!`,
    children ? `آپ کے بچوں (${children}) کی فیس کے واجبات:` : "آپ کی فیس کے واجبات:",
    `*${rs(due)}*`,
    "براہِ کرم جلد ادائیگی فرما دیں۔ اگر آپ ادا کر چکے ہیں تو اس پیغام کو نظر انداز کریں۔",
    `شکریہ\n${SCHOOL}, ${CITY}`,
  ].join("\n\n");
}
