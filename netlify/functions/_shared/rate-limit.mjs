// Durable fixed-window rate limiter on Netlify Blobs.
//
// Ported from DecisionPlay's netlify/functions/_shared/rate-limit-store.ts,
// with one deliberate difference: this version never falls back to an
// in-memory counter. In-memory limits reset on every cold start and are per
// container, so they cannot bound provider spend. If Blobs is unreachable the
// caller gets an error and must refuse the request (fail closed).
//
// Layout (store "ai-rate-limits", strong consistency):
//   rl/<bucket>/<subjectHash>/<windowStart>/<n>     n = 1..max
//
// A request is admitted by claiming one free slot n with an onlyIfNew write.
// Two concurrent requests can never claim the same slot, so a window admits
// at most `max` requests with no read-modify-write race. The list of the
// window prefix is only a hint for where to start probing.
//
// subjectHash is an HMAC of the subject (client IP, or "global" for the site
// budget), so raw IPs are never written to the store. Expired windows are
// deleted by the rate-limit-cleanup scheduled function.

import { createHmac } from "node:crypto";
import { getStore } from "@netlify/blobs";

export const RATE_LIMIT_STORE = "ai-rate-limits";
export const RATE_LIMIT_PREFIX = "rl/";
export const MINUTE_MS = 60 * 1000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

/** Longest window any bucket uses. Cleanup keeps slots at least this long. */
export const MAX_WINDOW_MS = DAY_MS;

export function defaultStore() {
  return getStore({ name: RATE_LIMIT_STORE, consistency: "strong" });
}

export function hashSubject(bucket, subject, env = process.env) {
  // Keyed with a server secret so a leaked store listing cannot be brute
  // forced back to IP addresses. RATE_LIMIT_HMAC_KEY is preferred; the
  // provider key is a fallback that is always present when these endpoints
  // do any work.
  const key =
    env.RATE_LIMIT_HMAC_KEY || env.MISTRAL_API_KEY || "accessmi-rate-limit";
  return createHmac("sha256", key)
    .update(`${bucket}:${subject}`)
    .digest("hex")
    .slice(0, 32);
}

export function windowStartMs(nowMs, windowMs) {
  return Math.floor(nowMs / windowMs) * windowMs;
}

export function slotPrefix(bucket, subjectHash, windowStart) {
  return `${RATE_LIMIT_PREFIX}${bucket}/${subjectHash}/${windowStart}/`;
}

export function parseSlotKey(key) {
  const m = /^rl\/([a-z0-9-]+)\/([0-9a-f]+)\/(\d+)\/(\d+)$/.exec(key);
  if (!m) return null;
  return {
    bucket: m[1],
    subjectHash: m[2],
    windowStart: Number(m[3]),
    slot: Number(m[4]),
  };
}

/**
 * Tries to admit one request against a single limit.
 * Resolves { ok, retryAfterSec }. Throws if the store fails; callers must
 * treat a throw as "refuse".
 */
export async function takeSlot(store, limit, subject, now = Date.now(), env = process.env) {
  if (!/^[a-z0-9-]+$/.test(limit.bucket)) throw new Error("bad bucket name");
  if (!(limit.max > 0) || !(limit.windowMs > 0)) throw new Error("bad limit");
  const start = windowStartMs(now, limit.windowMs);
  const retryAfterSec = Math.max(
    1,
    Math.ceil((start + limit.windowMs - now) / 1000),
  );
  const prefix = slotPrefix(limit.bucket, hashSubject(limit.bucket, subject, env), start);
  const { blobs } = await store.list({ prefix });
  if (blobs.length >= limit.max) return { ok: false, retryAfterSec };
  const take = async (n) => {
    const res = await store.set(`${prefix}${n}`, "1", { onlyIfNew: true });
    return Boolean(res && res.modified);
  };
  for (let n = blobs.length + 1; n <= limit.max; n += 1) {
    if (await take(n)) return { ok: true, retryAfterSec: 0 };
  }
  for (let n = 1; n <= blobs.length; n += 1) {
    if (await take(n)) return { ok: true, retryAfterSec: 0 };
  }
  return { ok: false, retryAfterSec };
}

/**
 * Applies limits in order and stops at the first refusal, so a request that
 * is refused per-IP never consumes the site-wide budget.
 * Each entry: { bucket, max, windowMs, subject, reason }.
 * Resolves { ok: true } or { ok: false, reason, retryAfterSec }.
 * Throws on store failure (fail closed).
 */
export async function enforceLimits(limits, { store = defaultStore(), now = Date.now(), env = process.env } = {}) {
  for (const limit of limits) {
    const r = await takeSlot(store, limit, limit.subject, now, env);
    if (!r.ok) return { ok: false, reason: limit.reason, retryAfterSec: r.retryAfterSec };
  }
  return { ok: true };
}

/** Site-wide daily request budget shared by every AI endpoint. */
export const DEFAULT_DAILY_AI_BUDGET = 300;

export function dailyAiBudget(env = process.env) {
  const n = Number.parseInt(env.AI_DAILY_REQUEST_BUDGET ?? "", 10);
  return Number.isSafeInteger(n) && n > 0 ? n : DEFAULT_DAILY_AI_BUDGET;
}
