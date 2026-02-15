import { useState } from "preact/hooks";
import type { ValidatedProtocol, Field, RunResult } from "../engine/types";
import { run } from "../engine/runner";
import type { FieldInput } from "../engine/runner";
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
          unit: field.type === "number" ? field.allowedUnits?.[0] || field.unit : undefined,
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
        const num = parseFloat(state.value);
        if (isNaN(num)) {
          setError(`Invalid number for ${field.label}`);
          return;
        }
        fieldInputs[field.id] = {
          value: num,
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

function renderField(
  field: Field,
  state: { value: string; unit?: string } | undefined,
  onValue: (id: string, value: string) => void,
  onUnit: (id: string, unit: string) => void,
) {
  if (!state) return null;

  switch (field.type) {
    case "number":
    case "integer": {
      const hasUnits = field.type === "number" && field.allowedUnits && field.allowedUnits.length > 1;
      return (
        <div class={shared.inputRow}>
          <input
            id={`field-${field.id}`}
            type="number"
            class={shared.input}
            value={state.value}
            min={field.min}
            max={field.max}
            step={field.type === "number" ? field.precision || "any" : 1}
            placeholder={field.type === "integer" ? "Enter whole number" : "Enter value"}
            onInput={(e) => onValue(field.id, (e.target as HTMLInputElement).value)}
          />
          {hasUnits && (
            <select
              class={shared.unitSelect}
              value={state.unit || field.allowedUnits![0]}
              onChange={(e) => onUnit(field.id, (e.target as HTMLSelectElement).value)}
              aria-label={`Unit for ${field.label}`}
            >
              {field.allowedUnits!.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          )}
        </div>
      );
    }

    case "boolean":
      return (
        <div style={{ display: "flex", gap: "var(--space-md)" }}>
          <label class={shared.checkbox}>
            <input
              type="radio"
              name={`field-${field.id}`}
              class={shared.checkboxInput}
              checked={state.value === "true"}
              onChange={() => onValue(field.id, "true")}
            />
            Yes
          </label>
          <label class={shared.checkbox}>
            <input
              type="radio"
              name={`field-${field.id}`}
              class={shared.checkboxInput}
              checked={state.value === "false"}
              onChange={() => onValue(field.id, "false")}
            />
            No
          </label>
        </div>
      );

    case "enum":
      return (
        <select
          id={`field-${field.id}`}
          class={shared.select}
          value={state.value}
          onChange={(e) => onValue(field.id, (e.target as HTMLSelectElement).value)}
        >
          <option value="" disabled>Select...</option>
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      );

    case "string":
      return (
        <input
          id={`field-${field.id}`}
          type="text"
          class={shared.input}
          value={state.value}
          maxLength={field.maxLength}
          placeholder="Enter text"
          onInput={(e) => onValue(field.id, (e.target as HTMLInputElement).value)}
        />
      );
  }
}

// Check if a numberCompare gate already provided a field value
function findGateValue(
  protocol: ValidatedProtocol,
  fieldId: string,
  gateResponses: Record<string, boolean | string | number>,
): number | undefined {
  for (const gate of protocol.gates) {
    if (gate.type === "numberCompare" && gate.fieldRef === fieldId) {
      const val = gateResponses[gate.id];
      if (typeof val === "number") return val;
    }
  }
  return undefined;
}
