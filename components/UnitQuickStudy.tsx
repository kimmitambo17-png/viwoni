"use client";
import { useEffect, useRef, useState } from "react";
import { db, type Unit } from "@/lib/db";
import {
  buildUnitStudyContext,
  dispatchQuickStudyRequest,
  isQuickStudyResponse,
  QUICK_STUDY_RESPONSE_EVENT,
  type QuickStudyResponse,
} from "@/lib/quick-study";
import { notifyDataChanged } from "@/lib/data-refresh";
import BentoPanel from "@/components/ui/BentoPanel";
import ThemedButton from "@/components/ui/ThemedButton";
import ThemedInput from "@/components/ui/ThemedInput";

const prompts = [
  ["Explain topic", "Explain the key ideas in this unit step by step, with a clear example."],
  ["CAT practice", "Give me one CAT-style question at a time, wait for my answer, then explain it."],
  ["Flashcards", "Create concise question-and-answer flashcards from this unit's topics and notes."],
  ["Summary", "Summarize this unit into concise study notes with key terms and likely exam points."],
] as const;

export default function UnitQuickStudy({ unit }: { unit: Unit }) {
  const [focus, setFocus] = useState("");
  const [status, setStatus] = useState("");
  const [response, setResponse] = useState<QuickStudyResponse>();
  const requestId = useRef("");

  useEffect(() => {
    const receiveResponse = (event: Event) => {
      if (!(event instanceof CustomEvent) || !isQuickStudyResponse(event.detail)) return;
      if (event.detail.id !== requestId.current) return;
      setResponse(event.detail);
      setStatus("");
    };
    window.addEventListener(QUICK_STUDY_RESPONSE_EVENT, receiveResponse);
    return () => window.removeEventListener(QUICK_STUDY_RESPONSE_EVENT, receiveResponse);
  }, []);

  async function study(template: string) {
    setStatus("");
    setResponse(undefined);
    const { data, error } = await db.from("takeaways")
      .select("provider, body")
      .eq("scope", "academics")
      .eq("ref", unit.id)
      .order("created_at", { ascending: false })
      .limit(8);
    if (error) {
      setStatus(`Could not load this unit's takeaways: ${error.message}`);
      return;
    }

    const id = crypto.randomUUID();
    const prompt = `${template}${focus.trim() ? ` Focus on: ${focus.trim()}.` : ""}`;
    requestId.current = id;
    dispatchQuickStudyRequest({
      id,
      prompt,
      context: buildUnitStudyContext(unit, data ?? []),
    });
    setStatus("Prompt loaded in Ask Viwoni. Send it there to get started.");
  }

  async function saveResponse() {
    if (!response) return;
    setStatus("");
    const { error } = await db.from("takeaways").insert({
      scope: "academics",
      ref: unit.id,
      provider: "Viwoni Quick study",
      body: `Prompt: ${response.prompt}\n\n${response.response}`,
    });
    if (error) {
      setStatus(`Could not save this response: ${error.message}`);
      return;
    }
    notifyDataChanged();
    setStatus("Study response saved to this unit's takeaways.");
  }

  return (
    <BentoPanel className="route-span-full" eyebrow="AI STUDY SUPPORT" title="Quick study">
      <p className="route-caption">Open Ask Viwoni with this unit&apos;s topics, assessments, notes, and saved takeaways.</p>
      <label className="block">Topic or question (optional)
        <ThemedInput className="mt-1 w-full" value={focus} onChange={event => setFocus(event.target.value)} placeholder="e.g. recurrence relations" />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        {prompts.map(([label, prompt]) => <ThemedButton key={label} type="button" onClick={() => study(prompt)}>{label}</ThemedButton>)}
      </div>
      {status && <p className="mt-2" role="status">{status}</p>}
      {response && <div className="card mt-3">
        <h3 className="!mt-0">Viwoni&apos;s study response</h3>
        <p className="whitespace-pre-wrap">{response.response}</p>
        <ThemedButton type="button" onClick={saveResponse}>Save response to takeaways</ThemedButton>
      </div>}
    </BentoPanel>
  );
}
