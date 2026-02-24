import type { Field } from "../engine/types";
import shared from "./shared.module.css";

export function renderField(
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
