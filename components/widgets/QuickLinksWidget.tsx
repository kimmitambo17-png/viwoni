"use client";

import { useEffect, useState, type FormEvent } from "react";
import { readUserConfig, saveUserConfig } from "@/lib/dashboard-preferences";

type Bookmark = { title: string; url: string };
const DEFAULT_LINKS: Bookmark[] = [
  { title: "JKUAT", url: "https://www.jkuat.ac.ke/" },
  { title: "GitHub", url: "https://github.com/" },
  { title: "Supabase", url: "https://supabase.com/dashboard" },
];

function validBookmark(value: unknown): value is Bookmark {
  if (!value || typeof value !== "object") return false;
  const item = value as Bookmark;
  try { return typeof item.title === "string" && item.title.length > 0 && ["http:", "https:"].includes(new URL(item.url).protocol); } catch { return false; }
}

export default function QuickLinksWidget() {
  const [links, setLinks] = useState(DEFAULT_LINKS);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("viwoni_quick_links");
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setLinks(parsed.filter(validBookmark).slice(0, 12));
      }
    } catch { /* Fall back to the default links. */ }
    let active = true;
    void readUserConfig().then(config => {
      if (active && config && Array.isArray(config.quickLinks)) {
        const saved = config.quickLinks.filter(validBookmark).slice(0, 12);
        if (saved.length) setLinks(saved);
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const rawUrl = String(form.get("url") ?? "").trim();
    const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    if (!title || !validBookmark({ title, url }) || links.length >= 12) return;
    const next = [...links, { title, url }];
    setLinks(next);
    try { window.localStorage.setItem("viwoni_quick_links", JSON.stringify(next)); } catch { /* Preference sync reports errors. */ }
    void saveUserConfig({ quickLinks: next }).catch(() => undefined);
    event.currentTarget.reset();
  }
  return (
    <section className="card widget quick-links-widget">
      <header className="widget-heading"><div><p className="eyebrow">YOUR SHORTCUTS</p><h2>Quick links</h2></div><button aria-expanded={editing} className="widget-quiet-button" onClick={() => setEditing(open => !open)} type="button">{editing ? "Done" : "Edit"}</button></header>
      <div className="quick-link-grid">{links.map(link => <div className="quick-link-item" key={`${link.title}-${link.url}`}><a href={link.url} rel="noreferrer" target="_blank"><span>{link.title.slice(0, 1).toUpperCase()}</span><strong>{link.title}</strong></a>{editing && <button aria-label={`Remove ${link.title}`} onClick={() => {
        const next = links.filter(item => item !== link);
        setLinks(next);
        try { window.localStorage.setItem("viwoni_quick_links", JSON.stringify(next)); } catch { /* Preference sync reports errors. */ }
        void saveUserConfig({ quickLinks: next }).catch(() => undefined);
      }} type="button">×</button>}</div>)}</div>
      {editing && links.length < 12 && <form className="quick-link-form" onSubmit={add}><input aria-label="Link title" name="title" placeholder="Label" required /><input aria-label="Link URL" name="url" placeholder="URL" required /><button type="submit">Add</button></form>}
    </section>
  );
}
