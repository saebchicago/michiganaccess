import { describe, it, expect, vi, afterEach } from "vitest";
import {
  AiRequestError,
  CHAT_LIMITS,
  fitChatHistory,
  postAiStream,
  readSseText,
} from "../aiStream";

function stream(chunks: string[]) {
  const enc = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
}

const delta = (t: string) =>
  `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`;

describe("fitChatHistory", () => {
  it("keeps at most 20 turns, caps each, and starts on a user turn", () => {
    const turns = Array.from({ length: 25 }, (_, i) => ({
      role: (i % 2 ? "assistant" : "user") as "user" | "assistant",
      content: "x".repeat(i === 24 ? 5000 : 10),
    }));
    const out = fitChatHistory(turns);
    expect(out.length).toBeLessThanOrEqual(CHAT_LIMITS.maxMessages);
    expect(out[0].role).toBe("user");
    expect(out[out.length - 1].content.length).toBe(CHAT_LIMITS.maxMessageChars);
  });

  it("drops the oldest turns to fit the total cap", () => {
    const big = "y".repeat(CHAT_LIMITS.maxMessageChars);
    const turns = Array.from({ length: 6 }, () => ({ role: "user" as const, content: big }));
    const out = fitChatHistory(turns);
    const total = out.reduce((n, m) => n + m.content.length, 0);
    expect(total).toBeLessThanOrEqual(CHAT_LIMITS.maxTotalChars);
  });
});

describe("readSseText", () => {
  it("joins deltas split across chunks and stops at [DONE]", async () => {
    const seen: string[] = [];
    const full = delta("Hel") + delta("lo") + "data: [DONE]\n\n" + delta("ignored");
    const text = await readSseText(stream([full.slice(0, 17), full.slice(17)]), (t) => seen.push(t));
    expect(text).toBe("Hello");
    expect(seen.at(-1)).toBe("Hello");
  });

  it("skips a line that is not JSON and keeps reading", async () => {
    const full = delta("A") + "data: {not json\n\n" + delta("B") + "data: [DONE]\n\n";
    const text = await readSseText(stream([full]), () => {});
    expect(text).toBe("AB");
  });
});

describe("postAiStream", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("surfaces the endpoint's error message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "Too many" }), { status: 429 })),
    );
    await expect(postAiStream("/x", {}, () => {})).rejects.toEqual(
      expect.objectContaining({ message: "Too many", status: 429 }),
    );
  });

  it("uses a generic message when the error body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>", { status: 502 })));
    const err = await postAiStream("/x", {}, () => {}).catch((e) => e);
    expect(err).toBeInstanceOf(AiRequestError);
    expect(err.message).toMatch(/unavailable/);
  });
});
