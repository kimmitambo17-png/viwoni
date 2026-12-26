"use client";
import { useEffect, useReducer, useRef, useState, type FormEvent } from "react";
import { useUnits } from "@/components/useUnits";
import ActionCard, { type Preview } from "@/components/ActionCard";
import { db } from "@/lib/db";
import { academicContext, careerContext, nudges } from "@/lib/ai";
import { useTable, type Skill, type TechEvent } from "@/lib/useTable";
import { appendConversation, promptInputReducer, type ConversationMessage } from "@/lib/conversation";
import { AGENT_STORAGE_KEY, AI_AGENTS, isAgentId, type AgentId } from "@/lib/agents";
import AgentSwitcher from "@/components/AgentSwitcher";
import {
  isQuickStudyRequest,
  QUICK_STUDY_REQUEST_EVENT,
  QUICK_STUDY_RESPONSE_EVENT,
  type QuickStudyRequest,
  type QuickStudyResponse,
} from "@/lib/quick-study";

type ProviderBadge = { provider: AgentId; fallbackFrom?: AgentId };
type ChatMessage = { role: "user" | "assistant"; text: string; provider?: ProviderBadge };
const FINANCE_PREFERENCE_KEY = "viwoni_include_finances";

function Panel({
  preferredProvider,
  setPreferredProvider,
  agentStorageMessage,
  includeFinances,
  onIncludeFinancesChange,
  financeStorageMessage,
  quickStudyRequest,
}: {
  preferredProvider: AgentId;
  setPreferredProvider: (provider: AgentId) => void;
  agentStorageMessage: string;
  includeFinances: boolean;
  onIncludeFinancesChange: (include: boolean) => void;
  financeStorageMessage: string;
  quickStudyRequest?: QuickStudyRequest;
}) {
  const [preview, setPreview] = useState<Preview>();
  const { units = [] } = useUnits();
  const skills = useTable<Skill>("skills", "name").rows;
  const events = useTable<TechEvent>("tech_events", "starts").rows;
  const tasks = useTable<{ title: string; kind: string; date: string }>("tasks", "date").rows;
  const [answer, setAnswer] = useState("");
  const [answerState, setAnswerState] = useState<"idle" | "thinking" | "pending" | "error">("idle");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, dispatchPrompt] = useReducer(promptInputReducer, { value: "", submitting: false });
  const inputRef = useRef<HTMLInputElement>(null);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const submittingRef = useRef(false);
  const historyRef = useRef<ConversationMessage[]>([]);
  const ownerRef = useRef<string | null>(null);
  const activeQuickStudyId = useRef<string | null>(null);
  const [quickStudyContext, setQuickStudyContext] = useState("");

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      const owner = session?.user.id ?? null;
      if (owner !== ownerRef.current) {
        historyRef.current = [];
        setMessages([]);
        setPreview(undefined);
      }
      ownerRef.current = owner;
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages, answerState, preview]);

  useEffect(() => {
    if (!quickStudyRequest) return;
    activeQuickStudyId.current = quickStudyRequest.id;
    setQuickStudyContext(quickStudyRequest.context);
    dispatchPrompt({ type: "change", value: quickStudyRequest.prompt });
    setAnswer("");
    setAnswerState("idle");
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [quickStudyRequest]);

  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingRef.current || !prompt.value.trim()) return;
    const question = prompt.value;
    const quickStudyIdAtStart = activeQuickStudyId.current;
    submittingRef.current = true;
    dispatchPrompt({ type: "begin" });
    setAnswer("Thinking…");
    setAnswerState("thinking");
    setPreview(undefined);
    let succeeded = false;
    try {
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
        preferredProvider,
        includeFinances,
        context: `${quickStudyContext ? `Active quick study context:\n${quickStudyContext}\n` : ""}${academicContext(units)}\n${careerContext(skills, events)}\n${tasks.filter(t => t.kind === "study").map(t => `Study block ${t.title} ${t.date}`).join("\n")}`,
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
      const j = await r.json() as {
        answer?: unknown;
        error?: unknown;
        details?: unknown;
        preview?: Preview;
        providerUsed?: unknown;
        usedFallback?: unknown;
        fallbackFrom?: unknown;
      };
      setPreview(r.ok ? j.preview : undefined);
      if (!r.ok) {
        const message = typeof j.error === "string" ? j.error : "Copilot request failed.";
        const details = j.details === undefined ? "" : `\nDetails: ${JSON.stringify(j.details)}`;
        setAnswer(`${message}${details}`);
        setAnswerState("error");
      } else {
        const provider = isAgentId(j.providerUsed) && j.providerUsed !== "auto"
          ? {
            provider: j.providerUsed,
            ...(isAgentId(j.fallbackFrom) && j.fallbackFrom !== "auto" && j.usedFallback === true
              ? { fallbackFrom: j.fallbackFrom }
              : {}),
          }
          : undefined;
        const responseText = typeof j.answer === "string" ? j.answer : nudges(units, events).join("\n");
        if (quickStudyIdAtStart && activeQuickStudyId.current === quickStudyIdAtStart && !j.preview) {
          window.dispatchEvent(new CustomEvent<QuickStudyResponse>(QUICK_STUDY_RESPONSE_EVENT, {
            detail: { id: quickStudyIdAtStart, prompt: question, response: responseText },
          }));
          activeQuickStudyId.current = null;
          setQuickStudyContext("");
        }
        setAnswer(responseText);
        setAnswerState(j.preview ? "pending" : "idle");
        const userMessage: ChatMessage = { role: "user", text: question };
        const assistantMessage: ChatMessage = {
          role: "assistant",
          text: responseText,
          ...(provider ? { provider } : {}),
        };
        setMessages(previous => [...previous, userMessage, assistantMessage].slice(-80));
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
    dispatchPrompt({ type: "settle", succeeded: true, draft: "" });
    requestAnimationFrame(() => inputRef.current?.focus());
    const proposal = committedPreview.lines.join("\n");
    for (let i = historyRef.current.length - 1; i >= 0; i--) {
      const message = historyRef.current[i];
      const editedAssessmentProposal = committedPreview.action.type === "configure_unit_assessments" &&
        message.text.includes(`unit_assessments: replace ${committedPreview.action.unit} structure`);
      if (message.role === "model" && (message.text.includes(proposal) || editedAssessmentProposal)) {
        historyRef.current[i] = { ...message, text: `${message.text}\nThe proposed change was committed.` };
        return;
      }
    }
  }

  function cancelPreview() {
    setPreview(undefined);
    setAnswer("Cancelled. Nothing was saved.");
    setAnswerState("idle");
    const message: ChatMessage = { role: "assistant", text: "Cancelled. Nothing was saved." };
    setMessages(previous => [...previous, message].slice(-80));
  }

  return (
    <>
    <div className="copilot-content">
      {agentStorageMessage && <p className="agent-switcher-notice" role="status">{agentStorageMessage}</p>}
      <p className="copilot-privacy" role="note">
        <strong>Privacy first · Tier-0 free</strong>
        <span>{includeFinances
          ? "Opt-in includes aggregated monthly spending, income, category, budget and savings-goal summaries. Account IDs, balances, transaction lists and raw health notes are excluded."
          : "Academic, career and Today schedule context only. Financial summaries are off; raw health notes and account balances are excluded."}</span>
      </p>
      <label className="copilot-finance-toggle">
        <input
          checked={includeFinances}
          onChange={event => onIncludeFinancesChange(event.currentTarget.checked)}
          type="checkbox"
        />
        <span>Include Finances</span>
      </label>
      {financeStorageMessage && <p className="agent-switcher-notice" role="status">{financeStorageMessage}</p>}
      <div aria-label="Copilot conversation" className="copilot-message-list" role="log" aria-live="polite">
        {messages.map((message, index) => (
          <article className={`copilot-message copilot-message-${message.role}`} key={`${index}-${message.role}`}>
            <span className="copilot-message-speaker">{message.role === "user" ? "You" : "Viwoni"}</span>
            <p>{message.text}</p>
            {message.provider && (
              <small className="copilot-provider-badge">
                via {AI_AGENTS.find(agent => agent.id === message.provider?.provider)?.label}
                {message.provider.fallbackFrom && ` (fallback from ${AI_AGENTS.find(agent => agent.id === message.provider?.fallbackFrom)?.label})`}
              </small>
            )}
          </article>
        ))}
        {(!messages.length || answerState === "thinking" || answerState === "error") && (
          <p className="copilot-answer" data-state={answerState} role={answerState === "error" ? "alert" : "status"}>
            <span className="glyph-strip" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} />)}</span>
            <span>{answer || "Ask about your units, CATs or events."}</span>
          </p>
        )}
        {preview && <ActionCard key={JSON.stringify(preview)} preview={preview} onCommitted={rememberCommit} onClose={cancelPreview} />}
        <div ref={messageEndRef} />
      </div>
    </div>
    <form onSubmit={ask} className="copilot-form" aria-busy={prompt.submitting} autoComplete="off">
        <input ref={inputRef} aria-label="Ask Viwoni" autoComplete="off" name="q" placeholder="Ask about units, CATs or events" value={prompt.value} onChange={e => dispatchPrompt({ type: "change", value: e.target.value })} disabled={prompt.submitting} required />
        <button disabled={prompt.submitting}>{prompt.submitting ? "Sending…" : "Ask"}</button>
    </form>
    </>
  );
}

export default function Copilot({ hidden = false }: { hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [preferredProvider, setPreferredProvider] = useState<AgentId>("auto");
  const [agentStorageMessage, setAgentStorageMessage] = useState("");
  const [includeFinances, setIncludeFinances] = useState(false);
  const [financeStorageMessage, setFinanceStorageMessage] = useState("");
  const [quickStudyRequest, setQuickStudyRequest] = useState<QuickStudyRequest>();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AGENT_STORAGE_KEY);
      if (isAgentId(saved)) setPreferredProvider(saved);
    } catch {
      setAgentStorageMessage("Saved agent preference could not be loaded.");
    }

    const syncAgent = (event: StorageEvent) => {
      if (event.key === AGENT_STORAGE_KEY && isAgentId(event.newValue)) {
        setPreferredProvider(event.newValue);
      }
      if (event.key === FINANCE_PREFERENCE_KEY) {
        setIncludeFinances(event.newValue === "true");
      }
    };
    try {
      setIncludeFinances(window.localStorage.getItem(FINANCE_PREFERENCE_KEY) === "true");
    } catch {
      setFinanceStorageMessage("Finance preference could not be loaded.");
    }
    window.addEventListener("storage", syncAgent);
    return () => window.removeEventListener("storage", syncAgent);
  }, []);

  useEffect(() => {
    if (!hidden) return;
    setOpen(false);
    setFullscreen(false);
  }, [hidden]);

  useEffect(() => {
    const onQuickStudyRequest = (event: Event) => {
      if (!(event instanceof CustomEvent) || !isQuickStudyRequest(event.detail)) return;
      setQuickStudyRequest(event.detail);
      setOpen(true);
      setHasOpened(true);
    };
    window.addEventListener(QUICK_STUDY_REQUEST_EVENT, onQuickStudyRequest);
    return () => window.removeEventListener(QUICK_STUDY_REQUEST_EVENT, onQuickStudyRequest);
  }, []);

  useEffect(() => {
    const openChat = () => {
      setOpen(true);
      setHasOpened(true);
    };
    window.addEventListener("viwoni:open-copilot", openChat);
    return () => window.removeEventListener("viwoni:open-copilot", openChat);
  }, []);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreen]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (fullscreen) setFullscreen(false);
      else setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen, open]);

  function toggleDrawer() {
    if (open) {
      setOpen(false);
      setFullscreen(false);
      return;
    }
    setOpen(true);
    setHasOpened(true);
  }

  function changeFinancePreference(enabled: boolean) {
    setIncludeFinances(enabled);
    try {
      window.localStorage.setItem(FINANCE_PREFERENCE_KEY, String(enabled));
      setFinanceStorageMessage("");
    } catch {
      setFinanceStorageMessage("Finance preference could not be saved.");
    }
  }

  return (
    <aside aria-label="Viwoni Copilot" className="copilot-dock">
      <button
        aria-controls={open ? "viwoni-copilot-panel" : undefined}
        aria-expanded={open}
        aria-label={open ? "Close Viwoni Copilot" : "Open Viwoni Copilot"}
        className="copilot-launcher liquid-pill liquid-sheen"
        onClick={toggleDrawer}
        type="button"
        hidden={hidden || open}
      >
        <span aria-hidden="true" className="copilot-orb"><span /></span>
        <span>{open ? "Copilot open" : "Ask Viwoni"}</span>
      </button>
      {open && fullscreen && (
        <div
          aria-hidden="true"
          className="copilot-fullscreen-backdrop"
          onClick={() => setFullscreen(false)}
        />
      )}
      {hasOpened && (
        <section
          aria-labelledby="viwoni-copilot-title"
          aria-modal={fullscreen || undefined}
          className={`copilot-popover glass glass-strong liquid-glass liquid-sheen${fullscreen ? " copilot-popover-fullscreen" : ""}`}
          id="viwoni-copilot-panel"
          role="dialog"
          hidden={!open}
        >
          <header className="copilot-header">
            <span aria-hidden="true" className="copilot-sheet-handle" />
            <div>
              <h2 id="viwoni-copilot-title">Viwoni Copilot</h2>
              <p>Tier-0 free overseer</p>
            </div>
            <AgentSwitcher value={preferredProvider} onChange={setPreferredProvider} />
            <button
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              aria-pressed={fullscreen}
              className="copilot-expand"
              onClick={() => setFullscreen(!fullscreen)}
              title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
              type="button"
            >
              <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
                {fullscreen
                  ? <path d="M8 3H3v5m0-5 7 7M16 3h5v5m0-5-7 7M3 16v5h5m-5 0 7-7m8 7h5v-5m0 5-7-7" />
                  : <path d="M3 9V3h6M3 3l7 7m5-7h6v6m0-6-7 7M3 15v6h6m-6 0 7-7m5 7h6v-6m0 6-7-7" />}
              </svg>
            </button>
            <button
              aria-label="Close Viwoni Copilot"
              className="copilot-close"
              onClick={() => { setOpen(false); setFullscreen(false); }}
              type="button"
            >
              ×
            </button>
          </header>
          <Panel
            preferredProvider={preferredProvider}
            setPreferredProvider={setPreferredProvider}
            agentStorageMessage={agentStorageMessage}
            includeFinances={includeFinances}
            onIncludeFinancesChange={changeFinancePreference}
            financeStorageMessage={financeStorageMessage}
            quickStudyRequest={quickStudyRequest}
          />
        </section>
      )}
    </aside>
  );
}
