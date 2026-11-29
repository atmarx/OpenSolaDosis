import { useState, useMemo } from "preact/hooks";
import type { ValidatedIntakeForm, IntakeFormResult } from "../engine/types";
import styles from "./Result.module.css";
import shared from "./shared.module.css";

interface Props {
  form: ValidatedIntakeForm;
  result: IntakeFormResult;
  onEdit: () => void;
  onStartOver: () => void;
}

export function IntakeResult({ form, result, onEdit, onStartOver }: Props) {
  const [copied, setCopied] = useState(false);

  const summaryText = useMemo(() => {
    return form.summaryTemplate
      .map((line) =>
        line.replace(/\{\{(\w+)\}\}/g, (_, key) => {
          return resolveTemplateVar(key, form, result);
        })
      )
      .join("\n");
  }, [form, result]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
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
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.formId}-${result.sessionId.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <p class={shared.sectionTitle}>Summary</p>
      <pre class={styles.summary}>{summaryText}</pre>

      <div class={`${styles.actions} no-print`}>
        <button
          class={styles.copyBtn}
          onClick={handleCopy}
          data-copied={copied ? "true" : undefined}
        >
          {copied ? "Copied" : "Copy Summary"}
        </button>
        <button class={styles.exportBtn} onClick={handleExportJSON}>
          Export JSON
        </button>
      </div>

      <p class={`${shared.helpText} no-print`}>
        Nothing here is stored or sent anywhere.  Copy, print and export carry what you entered, though:
        once it's on the clipboard, in Downloads or in a PDF, it's outside this tab and yours to protect.
      </p>

      <div class={shared.divider} />
      <div style={{ display: "flex", gap: "var(--space-sm)" }}>
        <button class={shared.btnSecondary} onClick={onEdit} style={{ flex: 1 }}>
          Edit Responses
        </button>
        <button class={shared.btnGhost} onClick={onStartOver}>
          New Form
        </button>
      </div>
    </div>
  );
}

function resolveTemplateVar(
  key: string,
  form: ValidatedIntakeForm,
  result: IntakeFormResult
): string {
  switch (key) {
    case "_formName":
      return form.metadata.displayName;
    case "_formVersion":
      return form.version;
    case "_formHash":
      return result.formHash.slice(0, 23);
    case "_sessionId":
      return result.sessionId;
    case "_timestamp":
      return result.timestamp;
    default: {
      const response = result.responses[key];
      if (response) {
        const unit = response.unit || "";
        return `${response.value} ${unit}`.trimEnd();
      }
      return "";
    }
  }
}
