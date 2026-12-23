import Link from "next/link";
import { requireUser } from "@/lib/auth";

export default async function NoAccess() {
  await requireUser();
  return <><div className="head"><h1>No access</h1></div><p className="panel">Your login does not have access to this. Ask the superadmin to allow it. <Link href="/">Go to the dashboard</Link></p></>;
}
