"use client";

import { AGENT_STORAGE_KEY, AI_AGENTS, isAgentId, type AgentId } from "@/lib/agents";
import { useState, type ChangeEvent } from "react";

export default function AgentSwitcher({
  value,
  onChange,
}: {
  value: AgentId;
  onChange: (provider: AgentId) => void;
}) {
  const [storageMessage, setStorageMessage] = useState("");

  function changeProvider(event: ChangeEvent<HTMLSelectElement>) {
    const provider = event.currentTarget.value;
    if (!isAgentId(provider)) return;

    onChange(provider);
    try {
      window.localStorage.setItem(AGENT_STORAGE_KEY, provider);
      setStorageMessage("");
    } catch {
      setStorageMessage("Preference could not be saved.");
    }
  }

  return (
    <label className="agent-switcher">
      <span className="sr-only">AI agent</span>
      <select aria-label="AI agent" onChange={changeProvider} value={value}>
        {AI_AGENTS.map(agent => (
          <option key={agent.id} title={agent.description} value={agent.id}>{agent.label}</option>
        ))}
      </select>
      {storageMessage && <span className="agent-switcher-notice" role="status">{storageMessage}</span>}
    </label>
  );
}
