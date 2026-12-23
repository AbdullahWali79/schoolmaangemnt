"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { MenuGroup } from "@/lib/menu";

/** Pages without a menu line of their own light up the one they belong to. */
const HOME: [string, string][] = [["/students", "/admissions"], ["/receipts", "/fees"], ["/teachers/payments", "/teachers/salaries"]];

/** Categories across the top on a computer, along the bottom on a phone. */
export function MainNav({ groups }: { groups: MenuGroup[] }) {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!nav.current?.contains(e.target as Node)) setOpen(null); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      nav.current?.querySelector<HTMLElement>("[aria-expanded=true]")?.focus();
      setOpen(null);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);

  const place = HOME.find(([from]) => path.startsWith(from))?.[1] ?? path;
  const current = groups.flatMap((g) => g.items.map((i) => i.href)).filter((href) => place === href || (href !== "/" && place.startsWith(`${href}/`))).sort((a, b) => b.length - a.length)[0];

  return (
    <nav aria-label="Main" ref={nav}>
      {groups.map(({ label, items }) => {
        const here = items.some((i) => i.href === current);
        if (items.length === 1) return <Link key={label} className="nav-top" href={items[0].href} aria-current={here ? "page" : undefined}>{label}</Link>;
        return (
          <div key={label} className="nav-group">
            <button type="button" className={here ? "nav-top here" : "nav-top"} aria-expanded={open === label} onClick={() => setOpen(open === label ? null : label)}>{label}</button>
            {open === label && <ul>{items.map((i) => <li key={i.href}><Link href={i.href} onClick={() => setOpen(null)} aria-current={i.href === current ? "page" : undefined}>{i.label}</Link></li>)}</ul>}
          </div>
        );
      })}
    </nav>
  );
}
