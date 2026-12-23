"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Items = (readonly [string, string])[];
const HOME: Record<string, string> = { reports: "/", students: "/admissions", receipts: "/fees" };

/** Across the top on a computer, along the bottom on a phone. */
export function MainNav({ pages, more }: { pages: Items; more: Items }) {
  const first = usePathname().split("/")[1];
  const current = HOME[first] ?? `/${first}`;
  const inMore = current === "/more" || more.some(([href]) => href === current);
  return (
    <nav aria-label="Main">
      {pages.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>{label}</Link>)}
      {more.map(([href, label]) => <Link key={href} href={href} className="wide-only" aria-current={href === current ? "page" : undefined}>{label}</Link>)}
      <Link href="/more" className="phone-only" aria-current={inMore ? "page" : undefined}>More</Link>
    </nav>
  );
}
