import { ProtocolBasis } from "./ProtocolBasis";
import { useState, useMemo } from "preact/hooks";
import Decimal, { display } from "../engine/decimal";
import { buildRecord, isWithheld } from "../engine/record";
import type { ValidatedProtocol, RunResult, ScopeValue } from "../engine/types";
import styles from "./Result.module.css";
import shared from "./shared.module.css";

interface Props {
  protocol: ValidatedProtocol;
  result: RunResult;
  onNewCalculation: () => void;
  onStartOver: () => void;
}

function formatScopeValue(v: ScopeValue): string {
  if (v instanceof Decimal) return display(v);
  return String(v);
}

export function Result({ protocol, result, onNewCalculation, onStartOver }: Props) {
  const [copied, setCopied] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  const hasHardStops = isWithheld(result);

  const summaryText = useMemo(() => buildRecord(protocol, result), [protocol, result]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for non-HTTPS
      const ta = document.createElement("textarea");
      ta.value = summaryText;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExportJSON = () => {
    const data = {
      ...result,
      withheld: hasHardStops,
      record: summaryText,
      // On a hard stop `outputs` is empty; the refused values are under
      // withheldOutputs, and the work stays so the refusal is documented.
      outputs: Object.fromEntries(
        Object.entries(result.outputs).map(([k, v]) => [k, formatScopeValue(v)])
      ),
      withheldOutputs: result.withheldOutputs && Object.fromEntries(
        Object.entries(result.withheldOutputs).map(([k, v]) => [k, formatScopeValue(v)])
      ),
      intermediates: Object.fromEntries(
        Object.entries(result.intermediates).map(([k, v]) => [k, formatScopeValue(v)])
      ),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.protocolId}-${result.sessionId.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div class={shared.warningBanner}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 1L14.93 13H1.07L8 1z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
            <path d="M8 6v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            <circle cx="8" cy="11" r="0.75" fill="currentColor" />
          </svg>
          <div class={shared.warningText}>
            {[
              ...result.gateResults
                .filter((g) => !g.passed && !g.blocker)
                .map((g) => protocol.gates.find((x) => x.id === g.gateId)?.failMessage ?? g.gateId),
              ...result.constraintResults
                .filter((c) => !c.passed && c.severity === "warning")
                .map((c) => c.message),
            ].join(" ")}
          </div>
        </div>
      )}

      {/* Hard stops */}
      {hasHardStops && (
        <div class={shared.dangerBanner}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <rect x="1" y="1" width="14" height="14" rx="2" stroke="currentColor" stroke-width="1.5" />
            <path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          </svg>
          <div class={shared.dangerText}>
            HARD STOP — {result.constraintResults
              .filter((c) => !c.passed && c.severity === "hardStop")
              .map((c) => c.message)
              .join(" ")}
          </div>
        </div>
      )}

      <ProtocolBasis protocol={protocol} />

      {/* Summary */}
      <p class={shared.sectionTitle}>Summary</p>
      <pre class={styles.summary}>{summaryText}</pre>

      {/* Action buttons */}
      <div class={`${styles.actions} no-print`}>
        <button
          class={styles.copyBtn}
          onClick={handleCopy}
          data-copied={copied ? "true" : undefined}
          title={hasHardStops
            ? "Copies the record of the refusal. Outputs are withheld."
            : "Copy the full calculation record to the clipboard"}
        >
          {copied ? "Copied" : hasHardStops ? "Copy Hard-Stop Record" : "Copy Record"}
        </button>
        <button class={styles.exportBtn} onClick={handleExportJSON}>
          Export JSON
        </button>
      </div>

      <p class={`${shared.helpText} no-print`}>
        Nothing here is stored or sent anywhere.  Copy, print and export carry what you entered, though:
        once it's on the clipboard, in Downloads or in a PDF, it's outside this tab and yours to protect.
      </p>

      {/* Constraint details */}
      {result.constraintResults.length > 0 && (
        <>
          <p class={shared.sectionTitle}>Constraint Checks</p>
          <div class={styles.constraintList}>
            {result.constraintResults.map((c) => (
              <div
                key={c.constraintId}
                class={styles.constraintItem}
                data-severity={c.passed ? "pass" : c.severity}
              >
                <span class={styles.constraintIcon}>
                  {c.passed ? "\u2713" : c.severity === "warning" ? "\u26A0" : "\u2717"}
                </span>
                <span>{c.details}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Transcript */}
      <div class={shared.divider} />
      <button
        class={styles.transcriptToggle}
        onClick={() => setShowTranscript(!showTranscript)}
        data-open={showTranscript ? "true" : undefined}
        aria-expanded={showTranscript}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M4 2l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        Calculation Transcript ({result.transcript.length} steps)
      </button>

      {showTranscript && (
        <div class={styles.transcriptList}>
          {result.conversions.map((c) => (
            <div key={`conv-${c.fieldId}`} class={styles.transcriptEntry}>
              <div class={styles.entryLabel}>{c.label}<span class={styles.entryBranch}>unit conversion</span></div>
              <div class={styles.entryFormula}>{c.enteredValue} {c.enteredUnit} × {c.factor}</div>
              <div class={styles.entryResult}>= {c.convertedValue} {c.canonicalUnit}</div>
            </div>
          ))}
          {result.transcript.map((entry) => (
            <div key={entry.stepId} class={styles.transcriptEntry}>
              <div class={styles.entryLabel}>
                {entry.label}
                {entry.branchTaken && (
                  <span class={styles.entryBranch}>{entry.branchTaken}</span>
                )}
              </div>
              <div class={styles.entryExplain}>{entry.explain}</div>
              <div class={styles.entryFormula}>{entry.expression}</div>
              <div class={styles.entryFormula}>{entry.substituted}</div>
              <div class={styles.entryResult}>
                = {entry.result}
                {entry.rounded && entry.rounded !== entry.result && (
                  <span class={styles.entryRounded}>
                    {" "}(rounded: {entry.rounded})
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bottom actions */}
      <div class={shared.divider} />
      <div style={{ display: "flex", gap: "var(--space-sm)" }}>
        <button class={shared.btnSecondary} onClick={onNewCalculation} style={{ flex: 1 }}>
          New Calculation
        </button>
        <button class={shared.btnGhost} onClick={onStartOver}>
          Change Protocol
        </button>
      </div>
    </div>
  );
}
