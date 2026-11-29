import { fieldInputError } from "../engine/runner";
import { useState } from "preact/hooks";
import type { ValidatedIntakeForm, IntakeFormResult } from "../engine/types";
import { renderField } from "./FieldRenderer";
import styles from "./IntakeForm.module.css";
import shared from "./shared.module.css";

interface FieldState {
  [fieldId: string]: { value: string; unit?: string };
}

interface Props {
  form: ValidatedIntakeForm;
  onResult: (result: IntakeFormResult) => void;
  onBack: () => void;
  initialValues?: FieldState;
}

function generateUUID(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function IntakeForm({ form, onResult, onBack, initialValues }: Props) {
  const [fields, setFields] = useState<FieldState>(() => {
    if (initialValues) return { ...initialValues };

    const initial: FieldState = {};
    for (const section of form.sections) {
      for (const field of section.fields) {
        if (field.type === "number" || field.type === "integer") {
          initial[field.id] = {
            value: "",
            unit: field.type === "number" ? field.allowedUnits?.[0] || field.unit : undefined,
          };
        } else {
          initial[field.id] = { value: "" };
        }
      }
    }
    return initial;
  });

  const allFields = form.sections.flatMap((s) => s.fields);

  const isComplete = allFields.every((field) => {
    if (!field.required) return true;
    const state = fields[field.id];
    if (!state) return false;
    if (field.type === "boolean") return state.value === "true" || state.value === "false";
    return state.value.trim() !== "";
  });

  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    setError(null);
    const responses: Record<string, { value: string; unit?: string }> = {};
    for (const field of allFields) {
      const state = fields[field.id];
      if (state && state.value.trim()) {
        // Same rules as a protocol field: type, range, length, units.
        const input = field.type === "boolean" ? { value: state.value === "true" } : { value: state.value, unit: state.unit };
        const problem = fieldInputError(field, input);
        if (problem) {
          setError(problem);
          return;
        }
        responses[field.id] = {
          value: state.value,
          unit: state.unit,
        };
      }
    }

    onResult({
      sessionId: generateUUID(),
      timestamp: new Date().toISOString(),
      formId: form.formId,
      formVersion: form.version,
      formHash: form._hash,
      responses,
    });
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
      {form.sections.map((section) => (
        <div key={section.id} class={styles.sectionBlock}>
          <div class={styles.sectionHeader}>{section.title}</div>
          {section.description && (
            <div class={styles.sectionDesc}>{section.description}</div>
          )}

          {section.fields.map((field) => (
            <div key={field.id} class={shared.fieldGroup}>
              <label class={shared.label} for={`field-${field.id}`}>
                {field.label}
                {field.required && <span style={{ color: "var(--color-danger-icon)", marginLeft: "4px" }}>*</span>}
              </label>
              {renderField(field, fields[field.id], updateField, updateUnit)}
              {field.helpText && <div class={shared.helpText}>{field.helpText}</div>}
            </div>
          ))}
        </div>
      ))}

      {error && (
        <div class={shared.dangerBanner} role="alert">
          <span class={shared.dangerText}>{error}</span>
        </div>
      )}

      <div class={shared.divider} />

      <div style={{ display: "flex", gap: "var(--space-sm)" }}>
        <button
          class={shared.btnSecondary}
          onClick={onBack}
          style={{ flex: "0 0 auto", width: "auto", padding: "var(--space-sm) var(--space-lg)" }}
        >
          Back
        </button>
        <button
          class={shared.btnPrimary}
          disabled={!isComplete}
          onClick={handleSubmit}
        >
          Generate Summary
        </button>
      </div>
    </div>
  );
}
