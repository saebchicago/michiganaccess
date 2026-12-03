// Shared request helpers for AccessMI Netlify Functions.
//
// Origin policy: only the production site may call these endpoints from a
// browser. There is no "*" CORS anywhere. Local origins are accepted only when
// Netlify reports the "dev" context (netlify dev), never in a deployed build.
//
// Client IP: keyed on x-nf-client-connection-ip only. That header is set by
// Netlify's edge from the TCP connection. x-forwarded-for is caller-supplied
// and trivially spoofed, so it is never read here.

export const PRODUCTION_ORIGINS = Object.freeze([
  "https://accessmi.org",
  "https://www.accessmi.org",
]);

const DEV_ORIGINS = Object.freeze([
  "http://localhost:8888",
  "http://localhost:8080",
  "http://localhost:5173",
  "http://localhost:4173",
]);

export function allowedOrigins(env = process.env) {
  const set = new Set(PRODUCTION_ORIGINS);
  if (env.CONTEXT === "dev") for (const o of DEV_ORIGINS) set.add(o);
  return set;
}

/** The request's Origin when it is on the allowlist, otherwise null. */
export function allowedOriginOf(req, env = process.env) {
  const origin = req.headers.get("origin");
  if (!origin) return null;
  return allowedOrigins(env).has(origin) ? origin : null;
}

/**
 * True when the request carries no Origin (a same-origin GET, which browsers
 * send without one) or an allowlisted Origin. A foreign Origin is refused.
 */
export function originPermitted(req, env = process.env) {
  const origin = req.headers.get("origin");
  return !origin || allowedOrigins(env).has(origin);
}

export function corsHeaders(origin, methods = "GET, OPTIONS") {
  const h = { Vary: "Origin" };
  if (origin) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = methods;
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Access-Control-Max-Age"] = "600";
  }
  return h;
}

export function clientIp(req) {
  const ip = (req.headers.get("x-nf-client-connection-ip") || "").trim();
  return ip || "unknown";
}

/**
 * The subject a per-client rate limit counts against. An IPv4 address is
 * used as is. An IPv6 address is reduced to its /64 prefix: one subscriber
 * line or cloud VM is normally given a whole /64, so counting single IPv6
 * addresses would let one client rotate through billions of them and make
 * the per-IP limits meaningless. IPv4-mapped IPv6 (::ffff:a.b.c.d) counts as
 * the IPv4 address. Anything unparseable is returned unchanged.
 */
export function rateLimitSubject(ip) {
  const raw = String(ip || "").trim().toLowerCase();
  if (!raw.includes(":")) return raw || "unknown";
  const addr = raw.replace(/^\[|\]$/g, "").split("%")[0];
  const mapped = /^(?:0{0,4}:){0,5}:?ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(addr);
  if (mapped) return mapped[1];
  const halves = addr.split("::");
  if (halves.length > 2) return raw;
  const toHextets = (part) => {
    if (!part) return [];
    const out = [];
    for (const piece of part.split(":")) {
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(piece)) {
        const [a, b, c, d] = piece.split(".").map(Number);
        out.push(((a << 8) | b).toString(16), ((c << 8) | d).toString(16));
      } else if (/^[0-9a-f]{1,4}$/.test(piece)) {
        out.push(piece);
      } else {
        return null;
      }
    }
    return out;
  };
  const head = toHextets(halves[0]);
  const tail = halves.length === 2 ? toHextets(halves[1]) : [];
  if (!head || !tail) return raw;
  const fill = 8 - head.length - tail.length;
  if (halves.length === 2 ? fill < 1 : fill !== 0) return raw;
  const full = [...head, ...Array(fill).fill("0"), ...tail];
  return `${full.slice(0, 4).map((h) => parseInt(h, 16).toString(16)).join(":")}::/64`;
}

export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

/**
 * Reads a request body as text, refusing anything larger than maxBytes so an
 * oversized payload is never buffered whole. Returns null when too large.
 */
export async function readBodyCapped(req, maxBytes) {
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}
