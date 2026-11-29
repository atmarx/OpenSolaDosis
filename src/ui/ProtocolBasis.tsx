import type { Protocol } from "../engine/types";
import shared from "./shared.module.css";

/**
 * Where the protocol's numbers come from.  FDA's Non-Device CDS Criterion 4
 * turns on the clinician being able to review the basis of a
 * recommendation, so the basis is on screen, not just in the JSON file.
 */
export function ProtocolBasis({ protocol }: { protocol: Protocol }) {
  const { references = [], evidenceBasis, demonstration } = protocol.metadata;
  if (!evidenceBasis && references.length === 0) return null;
  return (
    <details class={shared.helpText} style={{ margin: "var(--space-sm) 0 var(--space-md)" }}>
      <summary style={{ cursor: "pointer" }}>
        Basis for this protocol{demonstration ? " (demonstration)" : ""}
      </summary>
      {evidenceBasis && <p style={{ margin: "var(--space-xs) 0" }}>{evidenceBasis}</p>}
      {references.length > 0 && (
        <ul style={{ margin: "var(--space-xs) 0", paddingLeft: "1.25em" }}>
          {references.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
    </details>
  );
}
