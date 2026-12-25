export const AI_AGENTS = [
  { id: "auto", label: "Auto (Best Available)", description: "Try available providers in order." },
  { id: "gemini", label: "Gemini", description: "Google Gemini, the primary provider." },
  { id: "groq", label: "Groq", description: "Groq's OpenAI-compatible API." },
  { id: "openrouter", label: "OpenRouter Free", description: "Free models through OpenRouter." },
  { id: "nvidia", label: "NVIDIA NIM", description: "NVIDIA's OpenAI-compatible API." },
] as const;

export type AgentId = typeof AI_AGENTS[number]["id"];

export const AGENT_STORAGE_KEY = "viwoni_agent";

export function isAgentId(value: unknown): value is AgentId {
  return typeof value === "string" && AI_AGENTS.some(agent => agent.id === value);
}

export function parsePreferredProvider(value: unknown): AgentId | null {
  if (value === undefined) return "auto";
  return isAgentId(value) ? value : null;
}
