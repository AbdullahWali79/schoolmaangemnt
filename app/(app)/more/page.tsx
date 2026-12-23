import Link from "next/link";
import { menuFor } from "@/lib/menu";
import { requireUser } from "@/lib/auth";

export default async function More() {
  const { more } = menuFor(await requireUser());
  return <><div className="head"><h1>More</h1></div><ul className="menu panel">{more.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul></>;
}
