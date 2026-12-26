import type { Db } from "./db";

/** What a form sends: "" keeps the picture as it is, REMOVE deletes it, anything else is a new JPEG as a data URL. */
export const REMOVE = "remove";
/** Ten children with pictures still fit in the 1 MB a server action accepts. */
export const MAX_LENGTH = 80_000;
export const PHOTO = { width: 400, height: 480 };

export const isPhoto = (v: string) => v === "" || v === REMOVE || (v.length <= MAX_LENGTH && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v));

export type PhotoOwner = "student" | "teacher";

/** SQL for the picture's version, or null when there is none. It goes in the address, so a new picture shows at once. */
export const photoVersion = (owner: PhotoOwner, id: string) =>
  `(SELECT (extract(epoch FROM updated_at) * 1000)::bigint FROM ${owner}_photos WHERE ${owner}_id = ${id}) AS photo`;

export const photoUrl = (owner: PhotoOwner, id: number, version: number | null) => (version ? `/photos/${owner}/${id}?v=${version}` : undefined);

export async function savePhoto(db: Db, owner: PhotoOwner, id: number, photo: string) {
  if (photo === REMOVE) await db.query(`DELETE FROM ${owner}_photos WHERE ${owner}_id = $1`, [id]);
  else if (photo) await db.query(
    `INSERT INTO ${owner}_photos (${owner}_id, image) VALUES ($1, decode($2, 'base64'))
     ON CONFLICT (${owner}_id) DO UPDATE SET image = EXCLUDED.image, updated_at = now()`, [id, photo.slice(photo.indexOf(",") + 1)]);
}
