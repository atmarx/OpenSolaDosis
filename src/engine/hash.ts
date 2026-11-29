/**
 * Deterministic protocol content hash: SHA-256 over JSON with keys sorted at
 * every depth and no whitespace.  Array order is significant (steps run in
 * order).  Shared by the build (node:crypto) and the runtime self-check
 * (Web Crypto) so both hash byte-identical input.
 */
export function canonicalJson(data: unknown): string {
  return JSON.stringify(deepSortKeys(data));
}

function deepSortKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(deepSortKeys);
  if (obj !== null && typeof obj === "object") {
    // Null prototype: a "__proto__" key is stored as data, not swallowed.
    const sorted: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = deepSortKeys((obj as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return obj;
}

/** Runtime hash (browser, secure context). */
export async function computeHashWeb(data: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(data));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return `sha256:${hex}`;
}
