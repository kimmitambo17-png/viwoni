"use client";
import { useState, type FormEvent } from "react";
import { db } from "@/lib/db";
import { useTable } from "@/lib/useTable";
const providers = { Claude: "https://claude.ai", Gemini: "https://gemini.google.com", NotebookLM: "https://notebooklm.google.com" };
type Note = { id: string; ref: string; provider: string; body: string };
export default function Handoff({ scope, refKey, title, context, task }: { scope: "academics" | "career"; refKey: string; title: string; context: string; task: string }) {
  const { rows, error, run } = useTable<Note>("takeaways", "created_at");
  const [provider, setProvider] = useState<keyof typeof providers>("Claude");
  const [status, setStatus] = useState("");
  const brief = `# ${title}\n\n## Task\n${task}\n\n## Context\n${context}\n\n## Finish with\nFive short takeaways and next actions.\n`;
  function copy() {
    navigator.clipboard.writeText(brief).then(() => setStatus("Copied. Paste it into the chat."), () => setStatus("Copy failed. Use Download."));
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    run(db.from("takeaways").insert({ scope, ref: refKey, provider, body: String(new FormData(form).get("body")) }));
    form.reset();
  }
  return (
    <div className="card liquid-sheen mt-3">
      <b>Deep dive: {title}</b>
      <div className="my-2 flex flex-wrap items-center gap-2">
        <select value={provider} onChange={e => setProvider(e.target.value as keyof typeof providers)}>{Object.keys(providers).map(p => <option key={p}>{p}</option>)}</select>
        <button onClick={copy}>Copy brief</button>
        <a download="viwoni-brief.md" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(brief)}`}>Download</a>
        <a href={providers[provider]} target="_blank" rel="noreferrer">Open {provider}</a>
      </div>
      <p>{status || error}</p>
      <form onSubmit={save} className="flex flex-col gap-2"><textarea name="body" placeholder="Log takeaways back" required /><button>Save takeaways</button></form>
      {rows.filter(n => n.ref === refKey).map(n => <p key={n.id} className="mt-2 whitespace-pre-wrap">{n.provider}: {n.body}</p>)}
    </div>
  );
}
