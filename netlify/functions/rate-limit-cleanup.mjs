// netlify/functions/rate-limit-cleanup.mjs
//
// Scheduled daily. Deletes rate-limit slots (see _shared/rate-limit.mjs)
// whose window ended more than a day ago, so the Blobs store does not grow
// without bound. Every bucket's window is at most MAX_WINDOW_MS, so a slot
// whose window started before now - 2 * MAX_WINDOW_MS can no longer count.

import {
  MAX_WINDOW_MS,
  RATE_LIMIT_PREFIX,
  defaultStore,
  parseSlotKey,
} from "./_shared/rate-limit.mjs";

export async function cleanup({ store = defaultStore(), now = Date.now() } = {}) {
  const cutoff = now - 2 * MAX_WINDOW_MS;
  const { blobs } = await store.list({ prefix: RATE_LIMIT_PREFIX });
  let deleted = 0;
  for (const { key } of blobs) {
    const parsed = parseSlotKey(key);
    if (parsed && parsed.windowStart < cutoff) {
      await store.delete(key);
      deleted += 1;
    }
  }
  return deleted;
}

export default async () => {
  try {
    const deleted = await cleanup();
    console.log(`rate-limit-cleanup: deleted ${deleted} expired slot(s)`);
  } catch {
    console.error("rate-limit-cleanup: store unavailable");
  }
  return new Response(null, { status: 204 });
};

export const config = { schedule: "@daily" };
