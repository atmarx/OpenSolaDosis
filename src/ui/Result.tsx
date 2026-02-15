import { useState, useMemo } from "preact/hooks";
import Decimal from "decimal.js";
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
  if (v instanceof Decimal) return v.toString();
  return String(v);
}

export function Result({ protocol, result, onNewCalculation, onStartOver }: Props) {
  const [copied, setCopied] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  const hasHardStops = result.hardStops.length > 0;

  const summaryText = useMemo(() => {
    return buildSummary(protocol, result);
  }, [protocol, result]);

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
      outputs: Object.fromEntries(
        Object.entries(result.outputs).map(([k, v]) => [k, formatScopeValue(v)])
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
            {result.constraintResults
              .filter((c) => !c.passed && c.severity === "warning")
              .map((c) => c.message)
              .join(" ")}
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

      {/* Summary */}
      <p class={shared.sectionTitle}>Summary</p>
      <pre class={styles.summary}>{summaryText}</pre>

      {/* Action buttons */}
      <div class={`${styles.actions} no-print`}>
        <button
          class={styles.copyBtn}
          onClick={handleCopy}
          disabled={hasHardStops}
          data-copied={copied ? "true" : undefined}
          title={hasHardStops ? "Copy disabled due to hard stop" : "Copy summary to clipboard"}
        >
          {copied ? "Copied" : "Copy Summary"}
        </button>
        <button class={styles.exportBtn} onClick={handleExportJSON}>
          Export JSON
        </button>
      </div>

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

// ─── Summary Builder ──────────────────────────────────────────

function buildSummary(protocol: ValidatedProtocol, result: RunResult): string {
  if (protocol.summaryTemplate) {
    return protocol.summaryTemplate
      .map((line) =>
        line.replace(/\{\{(\w+)\}\}/g, (_, key) => {
          return resolveTemplateVar(key, protocol, result);
        })
      )
      .join("\n");
  }

  // Default summary format
  const lines: string[] = [
    `Protocol: ${protocol.metadata.displayName} v${protocol.version}`,
    `Hash: ${result.protocolHash.slice(0, 23)}`,
    "\u2500".repeat(34),
    "Inputs:",
  ];

  // Show field inputs from transcript context
  for (const field of protocol.fields) {
    const outputVal = result.outputs[field.id] ?? result.intermediates[field.id];
    if (outputVal !== undefined) {
      lines.push(`  ${field.label}: ${formatScopeValue(outputVal)}`);
    }
  }

  lines.push("", "Outputs:");
  for (const step of protocol.steps) {
    if (step.output) {
      const val = result.outputs[step.id];
      if (val !== undefined) {
        const unit = step.unit || "";
        lines.push(`  ${step.label}: ${formatScopeValue(val)} ${unit}`.trimEnd());
      }
    }
  }

  lines.push("\u2500".repeat(34));
  lines.push(result.timestamp);
  lines.push(`Session: ${result.sessionId}`);

  return lines.join("\n");
}

function resolveTemplateVar(
  key: string,
  protocol: ValidatedProtocol,
  result: RunResult
): string {
  switch (key) {
    case "_protocolName":
      return protocol.metadata.displayName;
    case "_protocolVersion":
      return protocol.version;
    case "_protocolHash":
      return result.protocolHash.slice(0, 23);
    case "_sessionId":
      return result.sessionId;
    case "_timestamp":
      return result.timestamp;
    default: {
      // Check outputs first, then intermediates
      const val = result.outputs[key] ?? result.intermediates[key];
      if (val !== undefined) {
        const step = protocol.steps.find((s) => s.id === key);
        const unit = step?.unit || "";
        return `${formatScopeValue(val)} ${unit}`.trimEnd();
      }
      // Check field inputs
      const fieldInput = result.fieldInputs[key];
      if (fieldInput) {
        const unit = fieldInput.unit || "";
        return `${fieldInput.value} ${unit}`.trimEnd();
      }
      return `{{${key}}}`;
    }
  }
}
