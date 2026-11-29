import { useState } from "preact/hooks";
import type { ValidatedProtocol, ValidatedIntakeForm } from "../engine/types";
import { useIntegrity, key } from "./useIntegrity";
import styles from "./ProtocolPicker.module.css";
import shared from "./shared.module.css";

interface Props {
  protocols: ValidatedProtocol[];
  onSelect: (protocol: ValidatedProtocol) => void;
  forms: ValidatedIntakeForm[];
  onSelectForm: (form: ValidatedIntakeForm) => void;
}

type Tab = "protocols" | "forms";

export function ProtocolPicker({ protocols, onSelect, forms, onSelectForm }: Props) {
  const hasForms = forms.length > 0;
  const [tab, setTab] = useState<Tab>("protocols");
  const integrity = useIntegrity(protocols);

  return (
    <div>
      {hasForms && (
        <div class={styles.tabBar}>
          <button
            class={styles.tab}
            data-active={tab === "protocols" ? "true" : undefined}
            onClick={() => setTab("protocols")}
          >
            Protocols
          </button>
          <button
            class={styles.tab}
            data-active={tab === "forms" ? "true" : undefined}
            onClick={() => setTab("forms")}
          >
            Forms
          </button>
        </div>
      )}

      {tab === "protocols" && (
        <>
          <p class={shared.sectionTitle}>Select Protocol</p>
          <div class={styles.list}>
            {protocols.map((p) => {
              const check = integrity[key(p)];
              const blocked = check === "mismatch" || check === "pending";
              return (
              <button
                key={key(p)}
                class={styles.protocolCard}
                onClick={() => onSelect(p)}
                disabled={blocked}
                data-integrity={check}
                aria-label={`Select ${p.metadata.displayName}`}
                title={check === "mismatch"
                  ? "Refused: this protocol no longer matches the hash recorded at build time"
                  : check === "unavailable"
                    ? "Integrity not re-checked: this page isn't a secure context (HTTPS)"
                    : p._hash}
              >
                <div class={styles.protocolName}>{p.metadata.displayName}</div>
                <div class={styles.protocolMeta}>
                  <span class={styles.route}>{p.metadata.route}</span>
                  <span class={styles.version}>v{p.version}</span>
                  {check === "unavailable" && <span class={shared.tag}>unverified</span>}
                  {p.metadata.jurisdictionTags.map((tag) => (
                    <span key={tag} class={shared.tag}>
                      {tag}
                    </span>
                  ))}
                </div>
                <div class={styles.protocolDesc}>{p.metadata.description}</div>
                {check === "mismatch" && (
                  <div class={shared.gateFailMsg}>Integrity check failed — this protocol doesn't match its build hash and can't be used.</div>
                )}
              </button>
              );
            })}
          </div>
        </>
      )}

      {tab === "forms" && (
        <>
          <p class={shared.sectionTitle}>Select Form</p>
          <div class={styles.list}>
            {forms.map((f) => (
              <button
                key={f.formId}
                class={styles.protocolCard}
                onClick={() => onSelectForm(f)}
                aria-label={`Select ${f.metadata.displayName}`}
              >
                <div class={styles.protocolName}>{f.metadata.displayName}</div>
                <div class={styles.protocolMeta}>
                  {f.metadata.category && (
                    <span class={styles.route}>{f.metadata.category}</span>
                  )}
                  <span class={styles.version}>v{f.version}</span>
                  {f.metadata.jurisdictionTags.map((tag) => (
                    <span key={tag} class={shared.tag}>
                      {tag}
                    </span>
                  ))}
                </div>
                <div class={styles.protocolDesc}>{f.metadata.description}</div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
