"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useTheme } from "@/components/ThemeProvider";

const PHOTO_KEY = "viwoni_pinned_photo";
const FILTER_KEY = "viwoni_pinned_photo_halftone";

export default function PhotoFrameWidget() {
  const { theme } = useTheme();
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const [halftone, setHalftone] = useState(false);
  useEffect(() => {
    try {
      setPhoto(window.localStorage.getItem(PHOTO_KEY) ?? "");
      setHalftone(window.localStorage.getItem(FILTER_KEY) === "true");
    } catch { setError("Pinned photo is unavailable on this device."); }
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
      {photo ? <div className={`pinned-photo-frame${theme === "nothing" && halftone ? " photo-halftone" : ""}`}><Image alt="Your pinned dashboard photo" className="pinned-photo" height={320} unoptimized src={photo} width={640} />{theme === "nothing" && halftone && <span aria-hidden="true" />}</div> : <div className="photo-placeholder"><span aria-hidden="true">＋</span><p>Pin a moment, a moodboard or a goal.</p></div>}
      {photo && theme === "nothing" && <label className="photo-filter-toggle"><input checked={halftone} onChange={event => {
        setHalftone(event.currentTarget.checked);
        try { window.localStorage.setItem(FILTER_KEY, String(event.currentTarget.checked)); } catch { setError("Photo filter preference could not be saved."); }
      }} type="checkbox" />Nothing halftone</label>}
      {error && <p aria-live="polite" className="widget-error">{error}</p>}
    </section>
  );
}
