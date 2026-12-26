"use client";
import { useState, type FormEvent } from "react";
import { db } from "@/lib/db";
import { useTable } from "@/lib/useTable";
import BentoPanel from "@/components/ui/BentoPanel";
import DataRowCard from "@/components/ui/DataRowCard";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedTextarea from "@/components/ui/ThemedTextarea";
const providers = [
  { name: "Gemini", url: "https://gemini.google.com/app", icon: "gemini" },
  { name: "NotebookLM", url: "https://notebook.google.com/", icon: "notebook" },
  { name: "Claude", url: "https://claude.ai/new", icon: "claude" },
] as const;
type Note = { id: string; ref: string; provider: string; body: string };
export default function Handoff({ scope, refKey, title, context, task, className = "" }: { scope: "academics" | "career"; refKey: string; title: string; context: string; task: string; className?: string }) {
  const { rows, error, run } = useTable<Note>("takeaways", "created_at");
  const [provider, setProvider] = useState("Study elsewhere");
  const [status, setStatus] = useState("");
  const brief = `# ${title}\n\n## Task\n${task}\n\n## Context\n${context}\n\n## Finish with\nFive short takeaways and next actions.\n`;
  function copy() {
    navigator.clipboard.writeText(brief).then(() => setStatus("Copied. Paste it into the chat."), () => setStatus("Copy failed. Use Download."));
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const error = await run(db.from("takeaways").insert({ scope, ref: refKey, provider, body: String(new FormData(form).get("body")) }));
    if (error) {
      setStatus(error.message);
      return;
    }
    setStatus("Takeaways saved.");
    form.reset();
  }
  return (
    <BentoPanel className={`handoff-panel${className ? ` ${className}` : ""}`} eyebrow="TAKEAWAYS & NOTES" title={title}>
      <div className="my-2 flex flex-wrap items-center gap-2">
        {providers.map(({ name, url, icon }) => <a
          key={name}
          aria-label={`Open ${name}`}
          className="handoff-provider"
          href={url}
          onClick={() => setProvider(name)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" className="h-5 w-5">
            {icon === "gemini" && <path d="M12 2.5 14.8 9.2 21.5 12l-6.7 2.8L12 21.5l-2.8-6.7L2.5 12l6.7-2.8L12 2.5Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" />}
            {icon === "notebook" && <><path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v13H7a2 2 0 0 1-2-2V4.5Z" stroke="currentColor" strokeWidth="1.7" /><path d="M8 8h7M8 11.5h7M8 15h5M7 20V6.5" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" /></>}
            {icon === "claude" && <><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M12 2.5v4M12 17.5v4M2.5 12h4m11 0h4M5.28 5.28l2.83 2.83m7.78 7.78 2.83 2.83m0-13.44-2.83 2.83m-7.78 7.78-2.83 2.83" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" /></>}
          </svg>
          <span>{name}</span>
        </a>)}
        <ThemedButton onClick={copy} type="button">Copy brief</ThemedButton>
        <a className="themed-download" download="viwoni-brief.md" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(brief)}`}>Download</a>
      </div>
      {(status || error) && <p className={error ? "route-error" : "route-status"} role={error ? "alert" : "status"}>{status || error}</p>}
      <form onSubmit={save} className="flex flex-col gap-2"><ThemedTextarea name="body" placeholder="Log takeaways back" required /><ThemedButton variant="primary">Save takeaways</ThemedButton></form>
      {rows.filter(n => n.ref === refKey).map(n => <DataRowCard key={n.id} title={n.provider} detail={n.body} />)}
    </BentoPanel>
  );
}
