import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchZIPDemographics } from "@/hooks/useCensusDemographics";
import { fetchZCTAData } from "@/lib/places-client";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("ZIP page requests that never answer", () => {
  it("gives up after 10 seconds and reports nothing", async () => {
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    vi.stubGlobal(
      "fetch",
      (_url: string, init?: RequestInit) =>
        new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const result = fetchZIPDemographics("48201");
    deadline.abort();
    await expect(result).resolves.toBeNull();
    expect(timeout).toHaveBeenCalledWith(10_000);
  });

  it("gives up on CDC PLACES after 10 seconds with an error", async () => {
    const deadline = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(deadline.signal);
    vi.stubGlobal(
      "fetch",
      (_url: string, init?: RequestInit) =>
        new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const result = fetchZCTAData("48201");
    deadline.abort();
    await expect(result).rejects.toThrow("aborted");
    expect(timeout).toHaveBeenCalledWith(10_000);
  });
});
