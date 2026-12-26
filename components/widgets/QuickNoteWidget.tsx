"use client";

import { useEffect, useState } from "react";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";

const NOTE_KEY = "viwoni_quick_note";

export default function QuickNoteWidget() {
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    try { setNote(window.localStorage.getItem(NOTE_KEY) ?? ""); } catch { /* Account copy can still load. */ }
    let active = true;
    void readUserConfig().then(config => {
      if (active && config && typeof config.quickNote === "string") setNote(config.quickNote);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  function update(value: string) {
    setNote(value);
    setSaved(false);
    try { window.localStorage.setItem(NOTE_KEY, value); } catch { /* Preference sync status will show remote failures. */ }
  }
  function sync() {
    void saveUserConfig({ quickNote: note }).then(() => setSaved(true), () => setSaved(false));
  }
  return (
    <section className="card widget quick-note-widget">
      <header className="widget-heading"><div><p className="eyebrow">A SPACE TO THINK</p><h2>Quick note</h2></div><span className="widget-meta">{saved ? "SYNCED" : "AUTO-SAVED"}</span></header>
      <textarea aria-label="Quick note" maxLength={2000} onBlur={sync} onChange={event => update(event.currentTarget.value)} placeholder="Jot something down…" value={note} />
    </section>
  );
}
