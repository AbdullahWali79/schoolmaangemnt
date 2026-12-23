import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { requireAdmin } from "@/lib/auth";
import { SCHOOL } from "@/lib/format";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return (
    <>
      <div className="top"><div className="top-in">
        <Link href="/" className="brand">{SCHOOL}</Link>
        <nav>
          <Link href="/admissions">Students</Link><Link href="/families">Families</Link><Link href="/fees">Fees</Link>
          <Link href="/yearly-charges">Yearly charges</Link><Link href="/settings">Settings</Link>
        </nav>
        <ActionForm action={logout} submit="Log out" quiet className="inline" />
      </div></div>
      {user.must_change_password && <div className="notice">You are still using the default password. <Link href="/settings#password">Change it now</Link></div>}
      <main>{children}</main>
    </>
  );
}
