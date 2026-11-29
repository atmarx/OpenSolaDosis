import { useState, useMemo } from "preact/hooks";
import type { ValidatedProtocol, Field } from "../engine/types";
import { toDecimal } from "../engine/decimal";
import shared from "./shared.module.css";

interface Props {
  protocol: ValidatedProtocol;
  onPass: (responses: Record<string, boolean | string | number>) => void;
  onBack: () => void;
}

interface GateState {
  [gateId: string]: boolean | string | number | undefined;
}

export function Gates({ protocol, onPass, onBack }: Props) {
  const [state, setState] = useState<GateState>({});
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  // Find fields referenced by numberCompare gates
  const referencedFields = useMemo(() => {
    const map = new Map<string, Field>();
    for (const gate of protocol.gates) {
      if (gate.type === "numberCompare") {
        const field = protocol.fields.find((f) => f.id === gate.fieldRef);
        if (field) map.set(gate.id, field);
      }
    }
    return map;
  }, [protocol]);

  const gateStatuses = useMemo(() => {
    return protocol.gates.map((gate) => {
      if (gate.type === "numberCompare") {
        // Preview only — the engine re-checks this gate against the field
        // as finally entered (in whatever unit) and that result is binding.
        const fieldVal = fieldValues[gate.fieldRef];
        if (!fieldVal) return "pending" as const;
        let num;
        try {
          num = toDecimal(fieldVal, gate.fieldRef);
        } catch {
          return "pending" as const;
        }
        const ok = (() => {
          switch (gate.operator) {
            case "<": return num.lt(gate.value);
            case ">": return num.gt(gate.value);
            case "<=": return num.lte(gate.value);
            case ">=": return num.gte(gate.value);
            case "==": return num.eq(gate.value);
            case "!=": return !num.eq(gate.value);
          }
        })();
        return ok ? "pass" as const : "fail" as const;
      }

      const response = state[gate.id];
      if (response === undefined) return "pending" as const;

      switch (gate.type) {
        case "boolean":
          return response === gate.expected ? "pass" : "fail";
        case "attestation":
          return response === gate.expectedText ? "pass" : "fail";
      }
    });
  }, [protocol.gates, state, fieldValues]);

  const allBlockersPassed = protocol.gates.every((gate, i) => {
    if (!gate.blocker) return true;
    return gateStatuses[i] === "pass";
  });

  const handleProceed = () => {
    const responses: Record<string, boolean | string | number> = {};
    for (const gate of protocol.gates) {
      if (gate.type === "numberCompare") {
        responses[gate.id] = fieldValues[gate.fieldRef] ?? "";
      } else {
        responses[gate.id] = state[gate.id] as boolean | string;
      }
    }
    onPass(responses);
  };

  return (
    <div>
      <p class={shared.sectionTitle}>Safety Gates</p>

      {protocol.gates.map((gate, i) => (
        <div
          key={gate.id}
          class={shared.gateItem}
          data-pass={gateStatuses[i] === "pass" ? "true" : undefined}
          data-fail={gateStatuses[i] === "fail" ? "true" : undefined}
        >
          <div class={shared.gateLabel}>{gate.label}</div>

          {gate.type === "boolean" && (
            <label class={shared.checkbox}>
              <input
                type="checkbox"
                class={shared.checkboxInput}
                checked={state[gate.id] === gate.expected}
                onChange={(e) => {
                  setState((s) => ({
                    ...s,
                    [gate.id]: (e.target as HTMLInputElement).checked
                      ? gate.expected
                      : !gate.expected,
                  }));
                }}
                aria-label={gate.label}
              />
              Confirmed
            </label>
          )}

          {gate.type === "attestation" && (
            <input
              type="text"
              class={shared.input}
              placeholder={`Type ${gate.expectedText} to confirm`}
              value={(state[gate.id] as string) || ""}
              onInput={(e) => {
                setState((s) => ({
                  ...s,
                  [gate.id]: (e.target as HTMLInputElement).value,
                }));
              }}
              aria-label={gate.label}
            />
          )}

          {gate.type === "numberCompare" && (() => {
            const field = referencedFields.get(gate.id);
            if (!field) return null;
            return (
              <input
                type="number"
                class={shared.input}
                placeholder={`${field.label} (${gate.unit})`}
                value={fieldValues[field.id] || ""}
                min={(field as { min?: number }).min}
                max={(field as { max?: number }).max}
                onInput={(e) => {
                  setFieldValues((s) => ({
                    ...s,
                    [field.id]: (e.target as HTMLInputElement).value,
                  }));
                }}
                aria-label={field.label}
              />
            );
          })()}

          {gateStatuses[i] === "fail" && gate.blocker && (
            <div class={shared.gateFailMsg}>{gate.failMessage}</div>
          )}
        </div>
      ))}

      <div class={shared.divider} />

      <div style={{ display: "flex", gap: "var(--space-sm)" }}>
        <button class={shared.btnSecondary} onClick={onBack} style={{ flex: "0 0 auto", width: "auto", padding: "var(--space-sm) var(--space-lg)" }}>
          Back
        </button>
        <button
          class={shared.btnPrimary}
          disabled={!allBlockersPassed}
          onClick={handleProceed}
        >
          {allBlockersPassed ? "Proceed to Calculator" : "Complete all gates to continue"}
        </button>
      </div>
    </div>
  );
}
