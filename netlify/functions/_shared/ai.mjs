// Shared pieces for the two AI endpoints (civic-copilot, appeal-generator):
// request validation, the site-wide request guard, and the upstream call.
//
// Request bodies and model output are never logged. Only status codes and
// fixed error labels reach the function log.

import {
  allowedOriginOf,
  clientIp,
  corsHeaders,
  json,
  rateLimitSubject,
  readBodyCapped,
} from "./http.mjs";
import {
  DAY_MS,
  MINUTE_MS,
  dailyAiBudget,
  enforceLimits,
} from "./rate-limit.mjs";

export const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";
export const MISTRAL_MODEL = "mistral-small-latest";
export const MAX_BODY_BYTES = 64 * 1024;
export const UPSTREAM_TIMEOUT_MS = 20_000;

export const CHAT_LIMITS = Object.freeze({
  maxMessages: 20,
  maxMessageChars: 4000,
  maxTotalChars: 16000,
  maxContextChars: 4000,
});

const CHAT_ROLES = new Set(["user", "assistant"]);

const isPlainObject = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Validates a chat request. Only "user" and "assistant" roles are accepted:
 * the system prompt is fixed on the server, so a caller cannot replace it.
 * Returns { ok: true, messages, context } or { ok: false, error }.
 */
export function validateChatBody(body) {
  if (!isPlainObject(body)) return { ok: false, error: "Request body must be a JSON object." };
  const { messages, context } = body;
  if (!Array.isArray(messages) || messages.length === 0)
    return { ok: false, error: "messages must be a non-empty array." };
  if (messages.length > CHAT_LIMITS.maxMessages)
    return { ok: false, error: `At most ${CHAT_LIMITS.maxMessages} messages are accepted.` };
  const clean = [];
  let total = 0;
  for (const m of messages) {
    if (!isPlainObject(m)) return { ok: false, error: "Each message must be an object." };
    if (typeof m.role !== "string" || !CHAT_ROLES.has(m.role))
      return { ok: false, error: "Message role must be user or assistant." };
    if (typeof m.content !== "string" || m.content.trim() === "")
      return { ok: false, error: "Message content must be a non-empty string." };
    if (m.content.length > CHAT_LIMITS.maxMessageChars)
      return { ok: false, error: `Each message is limited to ${CHAT_LIMITS.maxMessageChars} characters.` };
    total += m.content.length;
    clean.push({ role: m.role, content: m.content });
  }
  if (total > CHAT_LIMITS.maxTotalChars)
    return { ok: false, error: "The conversation is too long. Start a new one." };
  if (clean[clean.length - 1].role !== "user")
    return { ok: false, error: "The last message must be from the user." };
  if (context !== undefined && context !== null) {
    if (typeof context !== "string")
      return { ok: false, error: "context must be a string." };
    if (context.length > CHAT_LIMITS.maxContextChars)
      return { ok: false, error: `context is limited to ${CHAT_LIMITS.maxContextChars} characters.` };
  }
  const ctx = typeof context === "string" && context.trim() ? context : null;
  return { ok: true, messages: clean, context: ctx };
}

export const APPEAL_TYPES = Object.freeze([
  "internal",
  "external",
  "expedited",
  "federal",
  "fair-hearing",
]);

const APPEAL_FIELDS = Object.freeze({
  carrier: { max: 100, fallback: "Unknown carrier" },
  denialType: { max: 200, fallback: "Standard denial" },
  serviceDescription: { max: 1000, required: true },
  denialReason: { max: 1000, fallback: "Medical necessity" },
});

/** Validates an appeal-letter request. Mirrors the original zod schema. */
export function validateAppealBody(body) {
  if (!isPlainObject(body)) return { ok: false, error: "Request body must be a JSON object." };
  const out = {};
  for (const [field, rule] of Object.entries(APPEAL_FIELDS)) {
    const v = body[field];
    if (v !== undefined && v !== null && typeof v !== "string")
      return { ok: false, error: `${field} must be a string.` };
    const s = typeof v === "string" ? v.trim() : "";
    if (s.length > rule.max)
      return { ok: false, error: `${field} is limited to ${rule.max} characters.` };
    if (!s && rule.required) return { ok: false, error: `${field} is required.` };
    out[field] = s || rule.fallback;
  }
  const appealType = body.appealType ?? "internal";
  if (typeof appealType !== "string" || !APPEAL_TYPES.includes(appealType || "internal"))
    return { ok: false, error: "appealType is not recognized." };
  out.appealType = appealType || "internal";
  return { ok: true, value: out };
}

/**
 * Runs the checks every AI request passes before any provider call:
 * method, origin, configured key, body size, JSON, validation, rate limits
 * and the site-wide daily budget. Returns either { response } to send as-is,
 * or { origin, apiKey, value } to continue with.
 */
export async function guardAiRequest(req, { name, validate, perMinute, perDay }, deps = {}) {
  const env = deps.env ?? process.env;
  const origin = allowedOriginOf(req, env);
  const cors = corsHeaders(origin, "POST, OPTIONS");

  if (req.method === "OPTIONS") {
    return { response: new Response(null, { status: origin ? 204 : 403, headers: cors }) };
  }
  if (req.method !== "POST") {
    return { response: json(405, { error: "Method not allowed." }, { ...cors, Allow: "POST, OPTIONS" }) };
  }
  if (!origin) {
    return { response: json(403, { error: "This endpoint only accepts requests from accessmi.org." }, cors) };
  }

  const apiKey = env.MISTRAL_API_KEY;
  if (!apiKey) {
    return {
      response: json(
        503,
        { error: "The AI assistant is not available right now. It has not been configured on this server." },
        cors,
      ),
    };
  }

  const raw = await readBodyCapped(req, MAX_BODY_BYTES);
  if (raw === null) return { response: json(413, { error: "Request is too large." }, cors) };
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return { response: json(400, { error: "Request body must be valid JSON." }, cors) };
  }
  const checked = validate(body);
  if (!checked.ok) return { response: json(400, { error: checked.error }, cors) };

  // IPv6 clients are counted per /64 (see rateLimitSubject).
  const ip = rateLimitSubject(clientIp(req));
  let verdict;
  try {
    verdict = await enforceLimits(
      [
        { bucket: `${name}-ip-min`, max: perMinute, windowMs: MINUTE_MS, subject: ip, reason: "ip" },
        { bucket: `${name}-ip-day`, max: perDay, windowMs: DAY_MS, subject: ip, reason: "ip" },
        { bucket: "ai-global-day", max: dailyAiBudget(env), windowMs: DAY_MS, subject: "global", reason: "budget" },
      ],
      { store: deps.store, now: deps.now, env },
    );
  } catch {
    // Fail closed: without a working limiter there is no spend bound.
    console.error(`${name}: rate-limit store unavailable; refusing request`);
    return { response: json(503, { error: "The AI assistant is temporarily unavailable. Please try again later." }, cors) };
  }
  if (!verdict.ok) {
    const message =
      verdict.reason === "budget"
        ? "The AI assistant has reached its daily limit. Please try again tomorrow, or call 2-1-1 for help now."
        : "You're sending requests too quickly. Please wait and try again.";
    return {
      response: json(429, { error: message }, { ...cors, "Retry-After": String(verdict.retryAfterSec) }),
    };
  }

  return { origin, cors, apiKey, value: checked };
}

/**
 * Calls the provider with streaming on and returns the browser response.
 * The SSE body is passed through unchanged (OpenAI-compatible
 * `data: {"choices":[{"delta":{"content":...}}]}` lines), which is the shape
 * the AccessMI chat and appeal components parse.
 */
export async function streamCompletion({ name, apiKey, messages, maxTokens, temperature, cors }, deps = {}) {
  const fetchImpl = deps.fetch ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs ?? UPSTREAM_TIMEOUT_MS);
  let upstream;
  try {
    upstream = await fetchImpl(MISTRAL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MISTRAL_MODEL,
        messages,
        stream: true,
        max_tokens: maxTokens,
        temperature,
      }),
      signal: controller.signal,
      redirect: "error",
    });
  } catch {
    clearTimeout(timer);
    console.error(`${name}: provider request failed or timed out`);
    return json(502, { error: "The AI service did not respond. Please try again." }, cors);
  }
  clearTimeout(timer);
  if (!upstream.ok || !upstream.body) {
    console.error(`${name}: provider returned status ${upstream.status}`);
    await upstream.body?.cancel().catch(() => {});
    if (upstream.status === 429)
      return json(429, { error: "The AI service is busy. Please try again in a moment." }, { ...cors, "Retry-After": "30" });
    return json(502, { error: "The AI service returned an error. Please try again." }, cors);
  }
  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...cors,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
