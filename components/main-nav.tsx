"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [["/", "Dashboard"], ["/admissions", "Students"], ["/families", "Families"], ["/fees", "Fees"], ["/yearly-charges", "Yearly charges"], ["/settings", "Settings"]];
const HOME: Record<string, string> = { reports: "/", students: "/admissions", receipts: "/fees" };

/** Across the top on a computer, along the bottom on a phone. */
export function MainNav() {
  const first = usePathname().split("/")[1];
  const current = HOME[first] ?? `/${first}`;
  return <nav aria-label="Main">{PAGES.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>{label}</Link>)}</nav>;
}
