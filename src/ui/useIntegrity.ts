import { useEffect, useState } from "preact/hooks";
import { computeHashWeb } from "../engine/hash";
import type { ValidatedProtocol } from "../engine/types";

export type Integrity = "pending" | "ok" | "mismatch" | "unavailable";

/**
 * Re-hash every bundled protocol in the browser and compare with the hash the
 * build recorded.  "What you hash is what you run" then holds at run time,
 * not just at build time: a protocol edited after the build (or by a bad
 * merge into the bundle) is refused.  Web Crypto needs a secure context, so
 * plain-http dev servers report "unavailable" instead of blocking.
 */
export function useIntegrity(protocols: ValidatedProtocol[]): Record<string, Integrity> {
  const [state, setState] = useState<Record<string, Integrity>>(() =>
    Object.fromEntries(protocols.map((p) => [key(p), "pending" as Integrity]))
  );

  useEffect(() => {
    let cancelled = false;
    if (typeof crypto === "undefined" || !crypto.subtle) {
      setState(Object.fromEntries(protocols.map((p) => [key(p), "unavailable" as Integrity])));
      return;
    }
    Promise.all(
      protocols.map(async (p) => {
        const { _hash, ...body } = p;
        const actual = await computeHashWeb(body);
        return [key(p), actual === _hash ? "ok" : "mismatch"] as const;
      })
    ).then((pairs) => {
      if (!cancelled) setState(Object.fromEntries(pairs));
    });
    return () => {
      cancelled = true;
    };
  }, [protocols]);

  return state;
}

export function key(p: ValidatedProtocol): string {
  return `${p.protocolId}@${p.version}`;
}
