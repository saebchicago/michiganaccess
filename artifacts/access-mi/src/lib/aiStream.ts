/**
 * Client side of the AI endpoints. Both are Netlify Functions on this site's
 * own origin (netlify/functions/civic-copilot.mjs and appeal-generator.mjs);
 * the provider key never reaches the browser.
 *
 * The limits below mirror netlify/functions/_shared/ai.mjs. The server
 * enforces them; trimming here keeps a long conversation from being refused.
 */

export const CIVIC_COPILOT_URL = "/.netlify/functions/civic-copilot";
export const APPEAL_GENERATOR_URL = "/.netlify/functions/appeal-generator";

export const CHAT_LIMITS = {
  maxMessages: 20,
  maxMessageChars: 4000,
  maxTotalChars: 16000,
  maxContextChars: 4000,
} as const;

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/**
 * Keeps the most recent turns that fit the server's limits: at most 20
 * messages, each capped at 4000 characters, 16000 in total, starting at a
 * user turn so the history never opens mid-exchange.
 */
export function fitChatHistory(messages: ChatTurn[]): ChatTurn[] {
  const capped = messages
    .filter((m) => (m.role === "user" || m.role === "assistant") && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, CHAT_LIMITS.maxMessageChars) }))
    .slice(-CHAT_LIMITS.maxMessages);
  let total = capped.reduce((n, m) => n + m.content.length, 0);
  while (capped.length > 1 && total > CHAT_LIMITS.maxTotalChars) {
    total -= capped.shift()!.content.length;
  }
  while (capped.length > 1 && capped[0].role !== "user") capped.shift();
  return capped;
}

/**
 * Reads an OpenAI-compatible server-sent-event stream and calls onText with
 * the accumulated text after each delta. Resolves with the full text.
 */
export async function readSseText(
  body: ReadableStream<Uint8Array>,
  onText: (full: string) => void,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  let finished = false;
  while (!finished) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n")) !== -1) {
      let line = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 1);
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") {
        finished = true;
        break;
      }
      try {
        const delta = JSON.parse(payload)?.choices?.[0]?.delta?.content;
        if (typeof delta === "string" && delta) {
          full += delta;
          onText(full);
        }
      } catch {
        // Lines are split on "\n", so this line is complete. A line that is
        // not JSON is skipped; pushing it back into the buffer would retry
        // it forever and silently drop every delta after it.
        continue;
      }
    }
  }
  if (finished) await reader.cancel().catch(() => {});
  return full;
}

/** Error whose message is safe to show: it comes from the endpoint's fixed copy. */
export class AiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "AiRequestError";
    this.status = status;
  }
}

/** POSTs JSON to an AI endpoint and streams the reply text. */
export async function postAiStream(
  url: string,
  payload: unknown,
  onText: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  if (!resp.ok || !resp.body) {
    const err = (await resp.json().catch(() => null)) as { error?: unknown } | null;
    const message =
      err && typeof err.error === "string" && err.error
        ? err.error
        : "The AI assistant is unavailable right now. Please try again later.";
    throw new AiRequestError(message, resp.status);
  }
  return readSseText(resp.body, onText);
}
