import Link from "next/link";
import { MORE } from "@/lib/menu";
import { requireAdmin } from "@/lib/auth";

export default async function More() {
  await requireAdmin();
  return <><div className="head"><h1>More</h1></div><ul className="menu panel">{MORE.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul></>;
}
