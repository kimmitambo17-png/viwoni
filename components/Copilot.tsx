"use client";
import { useState, type FormEvent } from "react";
import { useUnits } from "@/components/useUnits";
import ActionCard, { type Preview } from "@/components/ActionCard";
import { getDb } from "@/lib/db";
import { academicContext, careerContext, nudges } from "@/lib/ai";
import { useTable, type Skill, type TechEvent } from "@/lib/useTable";

function Panel() {
  const [preview, setPreview] = useState<Preview>();
  const { units = [] } = useUnits();
  const skills = useTable<Skill>("skills", "name").rows;
  const events = useTable<TechEvent>("tech_events", "starts").rows;
  const tasks = useTable<{ title: string; kind: string; date: string }>("tasks", "date").rows;
  const [answer, setAnswer] = useState("");

  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const question = String(new FormData(e.currentTarget).get("q"));
    setAnswer("Thinking…");
    setPreview(undefined);
    try {
      const db = getDb();
      const { data } = await db.auth.getSession();
      let session = data.session;
      if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 60_000)) {
        const refreshed = await db.auth.refreshSession();
        if (refreshed.error || !refreshed.data.session) {
          setAnswer("Your sign-in session expired. Sign in again.");
          return;
        }
        session = refreshed.data.session;
      }
      if (!session.access_token) {
        setAnswer("Your sign-in session is unavailable. Sign in again.");
        return;
      }

      const payload = JSON.stringify({
        question,
        context: `${academicContext(units)}\n${careerContext(skills, events)}\n${tasks.filter(t => t.kind === "study").map(t => `Study block ${t.title} ${t.date}`).join("\n")}`,
      });
      const post = (accessToken: string) => fetch("/api/copilot", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
        body: payload,
      });
      let r = await post(session.access_token);
      if (r.status === 401) {
        const refreshed = await db.auth.refreshSession();
        const accessToken = refreshed.data.session?.access_token;
        if (refreshed.error || !accessToken) {
          setAnswer("Your sign-in session expired. Sign in again.");
          return;
        }
        r = await post(accessToken);
      }
      const j = await r.json() as { answer?: unknown; error?: unknown; details?: unknown; preview?: Preview };
      setPreview(r.ok ? j.preview : undefined);
      if (!r.ok) {
        const message = typeof j.error === "string" ? j.error : "Copilot request failed.";
        const details = j.details === undefined ? "" : `\nDetails: ${JSON.stringify(j.details)}`;
        setAnswer(`${message}${details}`);
      } else {
        setAnswer(typeof j.answer === "string" ? j.answer : nudges(units, events).join("\n"));
      }
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : `Offline.\n${nudges(units, events).join("\n")}`);
    }
  }

  return (
    <div className="copilot-content">
      <p className="copilot-privacy" role="note">
        <strong>Privacy first · Tier-0 free</strong>
        <span>Saved health and money records are not sent to Gemini. Anything you type is, including amounts. Don&apos;t type health issues or account balances.</span>
      </p>
      <p className="copilot-answer" aria-live="polite">{answer || "Ask about your units, CATs or events."}</p>
      {preview && <ActionCard key={JSON.stringify(preview)} preview={preview} onClose={() => { setPreview(undefined); setAnswer("Cancelled. Nothing was saved."); }} />}
      <form onSubmit={ask} className="copilot-form">
        <input aria-label="Ask Viwoni" name="q" placeholder="Ask about units, CATs or events" required />
        <button>Ask</button>
      </form>
    </div>
  );
}

export default function Copilot() {
  const [open, setOpen] = useState(false);

  return (
    <aside aria-label="Viwoni Copilot" className="copilot-dock">
      <button
        aria-controls={open ? "viwoni-copilot-panel" : undefined}
        aria-expanded={open}
        aria-label={open ? "Close Viwoni Copilot" : "Open Viwoni Copilot"}
        className="copilot-launcher liquid-pill liquid-sheen"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <span aria-hidden="true" className="copilot-orb"><span /></span>
        <span>{open ? "Copilot open" : "Ask Viwoni"}</span>
      </button>
      {open && (
        <section
          aria-labelledby="viwoni-copilot-title"
          className="copilot-popover glass glass-strong liquid-glass liquid-sheen"
          id="viwoni-copilot-panel"
          role="dialog"
        >
          <header className="copilot-header">
            <div>
              <h2 id="viwoni-copilot-title">Viwoni Copilot</h2>
              <p>Tier-0 free overseer</p>
            </div>
            <button
              aria-label="Close Viwoni Copilot"
              className="copilot-close"
              onClick={() => setOpen(false)}
              type="button"
            >
              ×
            </button>
          </header>
          <Panel />
        </section>
      )}
    </aside>
  );
}
