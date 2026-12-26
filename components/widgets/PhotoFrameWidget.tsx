"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Image from "next/image";

const PHOTO_KEY = "viwoni_pinned_photo";

export default function PhotoFrameWidget() {
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    try { setPhoto(window.localStorage.getItem(PHOTO_KEY) ?? ""); } catch { setError("Pinned photo is unavailable on this device."); }
  }, []);

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setError("This image could not be read.");
        return;
      }
      try {
        window.localStorage.setItem(PHOTO_KEY, reader.result);
        setPhoto(reader.result);
        setError("");
      } catch {
        setError("This image is too large to save in browser storage.");
      }
    };
    reader.onerror = () => setError("This image could not be read.");
    reader.readAsDataURL(file);
  }

  return (
    <section className="card widget photo-widget">
      <header className="widget-heading"><div><p className="eyebrow">MAKE IT YOURS</p><h2>Photo frame</h2></div><label className="photo-upload">Pin a photo<input accept="image/*" onChange={upload} type="file" /></label></header>
      {photo ? <Image alt="Your pinned dashboard photo" className="pinned-photo" height={320} unoptimized src={photo} width={640} /> : <div className="photo-placeholder"><span aria-hidden="true">＋</span><p>Pin a moment, a moodboard or a goal.</p></div>}
      {error && <p aria-live="polite" className="widget-error">{error}</p>}
    </section>
  );
}
