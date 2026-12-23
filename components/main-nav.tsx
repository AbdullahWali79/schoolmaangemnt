"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MORE, PAGES } from "@/lib/menu";

const HOME: Record<string, string> = { reports: "/", students: "/admissions", receipts: "/fees" };

/** Across the top on a computer, along the bottom on a phone. */
export function MainNav() {
  const first = usePathname().split("/")[1];
  const current = HOME[first] ?? `/${first}`;
  const inMore = current === "/more" || MORE.some(([href]) => href === current);
  return (
    <nav aria-label="Main">
      {PAGES.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>{label}</Link>)}
      {MORE.map(([href, label]) => <Link key={href} href={href} className="wide-only" aria-current={href === current ? "page" : undefined}>{label}</Link>)}
      <Link href="/more" className="phone-only" aria-current={inMore ? "page" : undefined}>More</Link>
    </nav>
  );
}
