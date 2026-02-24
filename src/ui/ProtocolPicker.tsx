import { useState } from "preact/hooks";
import type { ValidatedProtocol, ValidatedIntakeForm } from "../engine/types";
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
            {protocols.map((p) => (
              <button
                key={p.protocolId}
                class={styles.protocolCard}
                onClick={() => onSelect(p)}
                aria-label={`Select ${p.metadata.displayName}`}
              >
                <div class={styles.protocolName}>{p.metadata.displayName}</div>
                <div class={styles.protocolMeta}>
                  <span class={styles.route}>{p.metadata.route}</span>
                  <span class={styles.version}>v{p.version}</span>
                  {p.metadata.jurisdictionTags.map((tag) => (
                    <span key={tag} class={shared.tag}>
                      {tag}
                    </span>
                  ))}
                </div>
                <div class={styles.protocolDesc}>{p.metadata.description}</div>
              </button>
            ))}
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
