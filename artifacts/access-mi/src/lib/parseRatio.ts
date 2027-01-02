/**
 * Provider ratios are stored as text such as "1,426:1" (people per provider).
 * This is the only parser for them: stripping every non-digit instead reads
 * "1,426:1" as 14261.
 */
export function parseProviderRatio(value: string | null | undefined): number | null {
  const head = (value ?? "").split(":")[0].replace(/,/g, "").trim();
  if (!/^\d+(\.\d+)?$/.test(head)) return null;
  const n = Number(head);
  return n > 0 ? n : null;
}

/** A county health figure or benchmark: a "1,240:1" ratio or a "13.3%" rate. */
export function parseHealthValue(value: string | null | undefined): number | null {
  if (!value) return null;
  if (value.includes(":")) return parseProviderRatio(value);
  const n = parseFloat(value.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : null;
}
