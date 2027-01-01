/**
 * Escape a value for interpolation into an HTML string, such as a Leaflet
 * popup or tooltip. Use it for every value that comes from an upstream feed.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}
