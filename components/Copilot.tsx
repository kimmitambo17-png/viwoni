"use client";
import { useEffect, useReducer, useRef, useState, type FormEvent } from "react";
import { useUnits } from "@/components/useUnits";
import ActionCard, { type Preview } from "@/components/ActionCard";
import { getDb } from "@/lib/db";
import { academicContext, careerContext, nudges } from "@/lib/ai";
import { useTable, type Skill, type TechEvent } from "@/lib/useTable";
import { appendConversation, promptInputReducer, type ConversationMessage } from "@/lib/conversation";
import ThemeSwitcher from "@/components/ThemeSwitcher";

function Panel() {
  const [preview, setPreview] = useState<Preview>();
  const { units = [] } = useUnits();
  const skills = useTable<Skill>("skills", "name").rows;
  const events = useTable<TechEvent>("tech_events", "starts").rows;
  const tasks = useTable<{ title: string; kind: string; date: string }>("tasks", "date").rows;
  const [answer, setAnswer] = useState("");
  const [answerState, setAnswerState] = useState<"idle" | "thinking" | "pending" | "error">("idle");
  const [prompt, dispatchPrompt] = useReducer(promptInputReducer, { value: "", submitting: false });
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const historyRef = useRef<ConversationMessage[]>([]);
  const ownerRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const { data } = getDb().auth.onAuthStateChange((_event, session) => {
        const owner = session?.user.id ?? null;
        if (owner !== ownerRef.current) {
          historyRef.current = [];
          setPreview(undefined);
        }
        ownerRef.current = owner;
      });
      return () => data.subscription.unsubscribe();
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : "Supabase is not configured.");
      setAnswerState("error");
    }
  }, []);

  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingRef.current || !prompt.value.trim()) return;
    const question = prompt.value;
    submittingRef.current = true;
    dispatchPrompt({ type: "begin" });
    setAnswer("Thinking…");
    setAnswerState("thinking");
    setPreview(undefined);
    let succeeded = false;
    try {
      const db = getDb();
      const { data } = await db.auth.getSession();
      let session = data.session;
      if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 60_000)) {
        const refreshed = await db.auth.refreshSession();
        if (refreshed.error || !refreshed.data.session) {
          setAnswer("Your sign-in session expired. Sign in again.");
          setAnswerState("error");
          return;
        }
        session = refreshed.data.session;
      }
      if (!session.access_token) {
        setAnswer("Your sign-in session is unavailable. Sign in again.");
        setAnswerState("error");
        return;
      }

      const payload = JSON.stringify({
        question,
        history: historyRef.current,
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
          setAnswerState("error");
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
        setAnswerState("error");
      } else {
        const responseText = typeof j.answer === "string" ? j.answer : nudges(units, events).join("\n");
        setAnswer(responseText);
        setAnswerState(j.preview ? "pending" : "idle");
        const memoryText = j.preview
          ? `${responseText}\n${j.preview.lines.join("\n")}`
          : responseText;
        historyRef.current = appendConversation(
          appendConversation(historyRef.current, "user", question),
          "model",
          memoryText,
        );
        succeeded = true;
      }
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : `Offline.\n${nudges(units, events).join("\n")}`);
      setAnswerState("error");
    } finally {
      dispatchPrompt({ type: "settle", succeeded, draft: question });
      submittingRef.current = false;
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function rememberCommit(committedPreview: Preview) {
    const proposal = committedPreview.lines.join("\n");
    for (let i = historyRef.current.length - 1; i >= 0; i--) {
      const message = historyRef.current[i];
      if (message.role === "model" && message.text.includes(proposal)) {
        historyRef.current[i] = { ...message, text: `${message.text}\nThe proposed change was committed.` };
        return;
      }
    }
  }

  return (
    <div className="copilot-content">
      <p className="copilot-privacy" role="note">
        <strong>Privacy first · Tier-0 free</strong>
        <span>Saved health and money records are not sent to Gemini. Anything you type is, including amounts. Don&apos;t type health issues or account balances.</span>
      </p>
      <p className="copilot-answer" data-state={answerState} role={answerState === "error" ? "alert" : "status"} aria-live="polite">
        <span className="glyph-strip" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>
        <span>{answer || "Ask about your units, CATs or events."}</span>
      </p>
      {preview && <ActionCard key={JSON.stringify(preview)} preview={preview} onCommitted={rememberCommit} onClose={() => { setPreview(undefined); setAnswer("Cancelled. Nothing was saved."); }} />}
      <form onSubmit={ask} className="copilot-form" aria-busy={prompt.submitting}>
        <input ref={inputRef} aria-label="Ask Viwoni" name="q" placeholder="Ask about units, CATs or events" value={prompt.value} onChange={e => dispatchPrompt({ type: "change", value: e.target.value })} disabled={prompt.submitting} required />
        <button disabled={prompt.submitting}>{prompt.submitting ? "Sending…" : "Ask"}</button>
      </form>
    </div>
  );
}

export default function Copilot() {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <aside aria-label="Viwoni Copilot" className="copilot-dock">
      <button
        aria-controls={open ? "viwoni-copilot-panel" : undefined}
        aria-expanded={open}
        aria-label={open ? "Close Viwoni Copilot" : "Open Viwoni Copilot"}
        className="copilot-launcher liquid-pill liquid-sheen"
        onClick={() => { setOpen(!open); setHasOpened(true); }}
        type="button"
      >
        <span aria-hidden="true" className="copilot-orb"><span /></span>
        <span>{open ? "Copilot open" : "Ask Viwoni"}</span>
      </button>
      {hasOpened && (
        <section
          aria-labelledby="viwoni-copilot-title"
          className="copilot-popover glass glass-strong liquid-glass liquid-sheen"
          id="viwoni-copilot-panel"
          role="dialog"
          hidden={!open}
        >
          <header className="copilot-header">
            <div>
              <h2 id="viwoni-copilot-title">Viwoni Copilot</h2>
              <p>Tier-0 free overseer</p>
            </div>
            <ThemeSwitcher compact />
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
