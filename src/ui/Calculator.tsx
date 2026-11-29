import { useState } from "preact/hooks";
import type { ValidatedProtocol, RunResult } from "../engine/types";
import { run } from "../engine/runner";
import type { FieldInput } from "../engine/runner";
import { renderField } from "./FieldRenderer";
import shared from "./shared.module.css";

interface Props {
  protocol: ValidatedProtocol;
  gateResponses: Record<string, boolean | string | number>;
  onResult: (result: RunResult) => void;
  onBack: () => void;
}

interface FieldState {
  [fieldId: string]: { value: string; unit?: string };
}

export function Calculator({ protocol, gateResponses, onResult, onBack }: Props) {
  const [fields, setFields] = useState<FieldState>(() => {
    const initial: FieldState = {};
    for (const field of protocol.fields) {
      if (field.type === "number" || field.type === "integer") {
        // Check if gate already provided this value
        const gateValue = findGateValue(protocol, field.id, gateResponses);
        initial[field.id] = {
          value: gateValue !== undefined ? String(gateValue) : "",
          // Default to the canonical unit: that's the unit the gate asked in.
          unit: field.type === "number" ? field.unit : undefined,
        };
      } else if (field.type === "boolean") {
        initial[field.id] = { value: "" };
      } else if (field.type === "enum") {
        initial[field.id] = { value: "" };
      } else {
        initial[field.id] = { value: "" };
      }
    }
    return initial;
  });

  const [error, setError] = useState<string | null>(null);

  const isComplete = protocol.fields.every((field) => {
    if (!field.required) return true;
    const state = fields[field.id];
    if (!state) return false;
    if (field.type === "boolean") return state.value === "true" || state.value === "false";
    return state.value.trim() !== "";
  });

  const handleCalculate = () => {
    setError(null);

    const fieldInputs: Record<string, FieldInput> = {};
    for (const field of protocol.fields) {
      const state = fields[field.id];
      if (!state || (!field.required && !state.value.trim())) continue;

      if (field.type === "number" || field.type === "integer") {
        // Hand the engine the literal text: it parses to Decimal directly,
        // so no native float ever touches the value.  Range, integer and
        // unit checks are the engine's job, not the browser's.
        fieldInputs[field.id] = {
          value: state.value,
          unit: state.unit || (field.type === "number" ? field.unit : undefined),
        };
      } else if (field.type === "boolean") {
        fieldInputs[field.id] = { value: state.value === "true" };
      } else {
        fieldInputs[field.id] = { value: state.value };
      }
    }

    const result = run({
      protocol,
      protocolHash: protocol._hash,
      gates: gateResponses,
      fields: fieldInputs,
    });

    if (result.error) {
      setError(result.error);
      return;
    }

    onResult(result);
  };

  const updateField = (fieldId: string, value: string) => {
    setFields((prev) => ({
      ...prev,
      [fieldId]: { ...prev[fieldId], value },
    }));
  };

  const updateUnit = (fieldId: string, unit: string) => {
    setFields((prev) => ({
      ...prev,
      [fieldId]: { ...prev[fieldId], unit },
    }));
  };

  return (
    <div>
      <p class={shared.sectionTitle}>Enter Values</p>

      {protocol.fields.map((field) => (
        <div key={field.id} class={shared.fieldGroup}>
          <label class={shared.label} for={`field-${field.id}`}>
            {field.label}
            {field.required && <span style={{ color: "var(--color-danger-icon)", marginLeft: "4px" }}>*</span>}
          </label>
          {renderField(field, fields[field.id], updateField, updateUnit)}
          {field.helpText && <div class={shared.helpText}>{field.helpText}</div>}
        </div>
      ))}

      {error && (
        <div class={shared.dangerBanner}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5" />
            <path d="M8 4.5v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            <circle cx="8" cy="11" r="0.75" fill="currentColor" />
          </svg>
          <span class={shared.dangerText}>{error}</span>
        </div>
      )}

      <div class={shared.divider} />

      <div style={{ display: "flex", gap: "var(--space-sm)" }}>
        <button class={shared.btnSecondary} onClick={onBack} style={{ flex: "0 0 auto", width: "auto", padding: "var(--space-sm) var(--space-lg)" }}>
          Back
        </button>
        <button
          class={shared.btnPrimary}
          disabled={!isComplete}
          onClick={handleCalculate}
        >
          Calculate
        </button>
      </div>
    </div>
  );
}

// Check if a numberCompare gate already provided a field value
function findGateValue(
  protocol: ValidatedProtocol,
  fieldId: string,
  gateResponses: Record<string, boolean | string | number>,
): string | undefined {
  for (const gate of protocol.gates) {
    if (gate.type === "numberCompare" && gate.fieldRef === fieldId) {
      const val = gateResponses[gate.id];
      if (typeof val === "number" || typeof val === "string") return String(val);
    }
  }
  return undefined;
}
