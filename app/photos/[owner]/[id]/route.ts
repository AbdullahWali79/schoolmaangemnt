import { can } from "@/lib/access";
import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { toId } from "@/lib/family";

const none = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_request: Request, { params }: { params: Promise<{ owner: string; id: string }> }) {
  const { owner, id } = await params;
  if (owner !== "student" && owner !== "teacher") return none(404);
  const user = await currentUser();
  if (!user) return none(401);
  if (!(owner === "student" ? can(user, "students", "fees") : can(user, "teachers", "salaries"))) return none(403);
  const row = await one<{ image: string }>(`SELECT encode(image, 'base64') AS image FROM ${owner}_photos WHERE ${owner}_id = $1`, [toId(id)]);
  if (!row) return none(404);
  return new Response(Buffer.from(row.image, "base64"), {
    headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=3600" },
  });
}
