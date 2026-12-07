// Outbound fetch for the data proxies.
//
// Every upstream URL is checked against the calling function's host
// allowlist, both before the request and at every redirect hop (redirects
// are followed by hand with redirect: "manual", so a 30x cannot carry the
// request to a host nobody reviewed). Responses are size-capped while they
// stream in, and every request has a timeout.

import { corsHeaders, json, originPermitted, allowedOriginOf } from "./http.mjs";

export const DEFAULT_TIMEOUT_MS = 8000;
export const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;

export class UpstreamError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
  }
}

export function hostAllowed(hostname, allowedHosts) {
  const h = String(hostname).toLowerCase();
  return allowedHosts.some((d) => h === d || h.endsWith(`.${d}`));
}

function checkUrl(raw, allowedHosts) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new UpstreamError("Upstream URL is malformed");
  }
  if (u.protocol !== "https:") throw new UpstreamError("Upstream URL must use https");
  if (u.username || u.password) throw new UpstreamError("Upstream URL must not carry credentials");
  if (!hostAllowed(u.hostname, allowedHosts))
    throw new UpstreamError(`Upstream host ${u.hostname} is not on the allowlist`);
  return u;
}

async function readCapped(resp, maxBytes) {
  const declared = Number(resp.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await resp.body?.cancel().catch(() => {});
    throw new UpstreamError("Upstream response is too large");
  }
  if (!resp.body) return new Uint8Array(0);
  const reader = resp.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new UpstreamError("Upstream response is too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

/**
 * Fetches an allowlisted https URL. Resolves
 * { ok, status, contentType, bytes, text(), url } for any final status
 * (callers decide what a non-2xx means). Throws UpstreamError on a
 * disallowed host or redirect, a timeout, a network failure or an oversized
 * body.
 */
export async function fetchAllowed(rawUrl, opts) {
  const {
    allowedHosts,
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxBytes = DEFAULT_MAX_BYTES,
    fetchImpl = fetch,
  } = opts;
  let target = checkUrl(rawUrl, allowedHosts);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    for (let hop = 0; ; hop += 1) {
      let resp;
      try {
        resp = await fetchImpl(target.toString(), {
          headers,
          redirect: "manual",
          signal: controller.signal,
        });
      } catch {
        throw new UpstreamError(
          controller.signal.aborted ? "Upstream request timed out" : "Upstream request failed",
        );
      }
      if (resp.status >= 300 && resp.status < 400) {
        await resp.body?.cancel().catch(() => {});
        const loc = resp.headers.get("location");
        if (!loc || hop >= MAX_REDIRECTS) throw new UpstreamError("Upstream redirect refused", resp.status);
        target = checkUrl(new URL(loc, target).toString(), allowedHosts);
        continue;
      }
      let bytes;
      try {
        bytes = await readCapped(resp, maxBytes);
      } catch (err) {
        if (err instanceof UpstreamError) throw err;
        throw new UpstreamError(
          controller.signal.aborted ? "Upstream request timed out" : "Upstream read failed",
        );
      }
      return {
        ok: resp.ok,
        status: resp.status,
        contentType: resp.headers.get("content-type") ?? "",
        bytes,
        url: target.toString(),
        text: () => new TextDecoder().decode(bytes),
      };
    }
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Common front matter for a GET data proxy: preflight, method and origin.
 * Returns { response } to send as-is, or { cors } to continue with.
 */
export function guardGet(req, env = process.env) {
  const origin = allowedOriginOf(req, env);
  const cors = corsHeaders(origin, "GET, OPTIONS");
  if (req.method === "OPTIONS")
    return { response: new Response(null, { status: origin ? 204 : 403, headers: cors }) };
  if (req.method !== "GET")
    return { response: json(405, { error: "Method not allowed." }, { ...cors, Allow: "GET, OPTIONS" }) };
  if (!originPermitted(req, env))
    return { response: json(403, { error: "This endpoint only serves accessmi.org." }, cors) };
  return { cors };
}

/** Cache headers for a successful proxy response, browser and Netlify CDN. */
export function cacheHeaders(seconds) {
  return {
    "Cache-Control": `public, max-age=${seconds}`,
    "Netlify-CDN-Cache-Control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds}`,
  };
}

/** A small per-instance TTL cache, like the in-memory caches of the originals. */
export function ttlCache(ttlMs) {
  const m = new Map();
  return {
    get(key, now = Date.now()) {
      const e = m.get(key);
      if (!e) return undefined;
      if (now - e.ts > ttlMs) return undefined;
      return e.value;
    },
    stale(key) {
      return m.get(key)?.value;
    },
    set(key, value, now = Date.now()) {
      if (m.size > 200) m.clear();
      m.set(key, { value, ts: now });
    },
    clear() {
      m.clear();
    },
  };
}
