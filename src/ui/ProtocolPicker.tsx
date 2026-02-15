import type { ValidatedProtocol } from "../engine/types";
import styles from "./ProtocolPicker.module.css";
import shared from "./shared.module.css";

interface Props {
  protocols: ValidatedProtocol[];
  onSelect: (protocol: ValidatedProtocol) => void;
}

export function ProtocolPicker({ protocols, onSelect }: Props) {
  return (
    <div>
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
    </div>
  );
}
