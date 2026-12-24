import { duesMessage, whatsappUrl } from "@/lib/whatsapp";

/** Phone number that opens WhatsApp with the dues message ready to send. Plain text when nothing is due. */
export function DuesPhone({ family, childNames, due }: {
  family: { father_name: string; father_phone: string | null; whatsapp: string | null }; childNames: string | null; due: number;
}) {
  const phone = family.whatsapp ?? family.father_phone ?? "";
  const url = due > 0 ? whatsappUrl(phone, duesMessage({ father: family.father_name, children: childNames, due })) : undefined;
  if (!url) return <>{phone}</>;
  return <a href={url} target="_blank" rel="noreferrer" title="Send dues message on WhatsApp">{phone}</a>;
}
