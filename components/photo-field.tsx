"use client";

import { useRef, useState } from "react";
import { MAX_LENGTH, PHOTO, REMOVE } from "@/lib/photo";

/** Cuts the picture to passport shape and makes it small, so photos straight from a phone camera work too. */
async function shrink(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height } = PHOTO, scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, width, height);
    c.drawImage(image, (width - w) / 2, (height - h) / 4, w, h); // cuts less from the top, where the head is
    for (const quality of [0.85, 0.7, 0.5, 0.3, 0.1]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= MAX_LENGTH) return photo;
    }
    throw new Error("Too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Optional picture. Keeps its own value in a plain form; the admission form passes value and onChange. */
export function PhotoField({ current, name = "photo", value, onChange }: { current?: string; name?: string; value?: string; onChange?: (photo: string) => void }) {
  const [own, setOwn] = useState("");
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const photo = value ?? own, set = onChange ?? setOwn;
  const shown = photo === REMOVE ? undefined : photo || current;

  async function choose(chosen?: File) {
    if (!chosen) return;
    setError("");
    try {
      set(await shrink(chosen));
    } catch {
      setError("This picture could not be opened. Choose a JPG or PNG picture.");
    }
  }

  return (
    <div className="field wide" role="group" aria-label="Picture">
      <span className="label"><span>Picture (optional)</span><span className="urdu" lang="ur" dir="rtl">تصویر</span></span>
      <div className="photo-field">
        <div className="photo">{shown ? <img src={shown} alt="Chosen picture" /> : "No picture"}</div>
        <div>
          <button type="button" className="button secondary" onClick={() => file.current?.click()}>{shown ? "Change picture" : "Add picture"}</button>
          {shown && <button type="button" className="link-button" onClick={() => { if (window.confirm("Remove this picture?")) set(current ? REMOVE : ""); }}>Remove picture</button>}
          {photo === REMOVE && <p className="muted">The picture is deleted when you save.</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
      {/* A text input, not type="hidden", so that it is kept with the other fields when the site is updated. */}
      <input type="text" hidden name={name} value={photo} onChange={(e) => set(e.target.value)} />
    </div>
  );
}
