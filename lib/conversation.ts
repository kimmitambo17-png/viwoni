import { z } from "zod";

export const MAX_HISTORY_MESSAGES = 8;
const MAX_MESSAGE_LENGTH = 1000;

export const ConversationMessageSchema = z.strictObject({
  role: z.enum(["user", "model"]),
  text: z.string().max(MAX_MESSAGE_LENGTH),
});
export const ConversationHistorySchema = z.array(ConversationMessageSchema).max(MAX_HISTORY_MESSAGES);
export type ConversationMessage = z.infer<typeof ConversationMessageSchema>;

export function appendConversation(
  history: ConversationMessage[],
  role: ConversationMessage["role"],
  text: string,
): ConversationMessage[] {
  return [...history, { role, text: text.slice(0, MAX_MESSAGE_LENGTH) }].slice(-MAX_HISTORY_MESSAGES);
}

export function toGeminiContents(history: ConversationMessage[], prompt: string) {
  return [
    ...history.map(message => ({ role: message.role, parts: [{ text: message.text }] })),
    { role: "user" as const, parts: [{ text: prompt }] },
  ];
}

export type PromptInputState = { value: string; submitting: boolean };
export type PromptInputAction =
  | { type: "begin" }
  | { type: "settle"; succeeded: boolean; draft: string }
  | { type: "change"; value: string };

export function promptInputReducer(state: PromptInputState, action: PromptInputAction): PromptInputState {
  if (action.type === "change") return { ...state, value: action.value };
  if (action.type === "begin") return { value: "", submitting: true };
  return { value: action.succeeded ? "" : action.draft, submitting: false };
}
