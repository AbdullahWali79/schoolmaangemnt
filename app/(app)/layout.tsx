import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { MainNav } from "@/components/main-nav";
import { requireUser } from "@/lib/auth";
import { SCHOOL } from "@/lib/format";
import { menuFor } from "@/lib/menu";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  return (
    <>
      <div className="top"><div className="top-in">
        <Link href="/" className="brand">{SCHOOL}</Link>
        <MainNav groups={menuFor(user)} />
        <ActionForm action={logout} submit="Log out" quiet className="inline" />
      </div></div>
      {user.must_change_password && <div className="notice">You are still using the first password you were given. <Link href="/settings#password">Change it now</Link></div>}
      <main>{children}</main>
    </>
  );
}
