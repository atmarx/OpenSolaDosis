import { useState } from "preact/hooks";
import type { ValidatedProtocol, RunResult } from "../engine/types";
import { protocols } from "../protocols";
import { useSettings, type Theme } from "./useSettings";
import { ProtocolPicker } from "./ProtocolPicker";
import { Gates } from "./Gates";
import { Calculator } from "./Calculator";
import { Result } from "./Result";
import { HelpModal } from "./HelpModal";
import meta from "../../meta.json";
import styles from "./App.module.css";

type Screen =
  | { type: "pick" }
  | { type: "gates"; protocol: ValidatedProtocol }
  | { type: "calc"; protocol: ValidatedProtocol; gateResponses: Record<string, boolean | string | number> }
  | { type: "result"; protocol: ValidatedProtocol; result: RunResult };

const STEPS = ["Protocol", "Gates", "Calculate", "Result"] as const;

function getStepIndex(screen: Screen["type"]): number {
  switch (screen) {
    case "pick": return 0;
    case "gates": return 1;
    case "calc": return 2;
    case "result": return 3;
  }
}

const THEME_LABELS: Record<Theme, string> = {
  light: "\u2600",
  dark: "\u263E",
  system: "\u25D0",
};

const THEME_CYCLE: Theme[] = ["system", "light", "dark"];

export function App() {
  const { settings, setSettings, resolvedTheme } = useSettings();
  const [screen, setScreen] = useState<Screen>({ type: "pick" });
  const [helpOpen, setHelpOpen] = useState(false);

  const currentStep = getStepIndex(screen.type);

  const cycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(settings.theme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    setSettings({ theme: next });
  };

  return (
    <>
      {/* Background */}
      <div class={styles.backgroundLayer}>
        <div
          class={styles.backgroundImage}
          data-hidden={!settings.showBackground ? "true" : undefined}
          data-theme={resolvedTheme}
        />
      </div>

      {/* Settings Bar */}
      <div class={`${styles.settingsBar} no-print`}>
        <button
          class={styles.settingsBtn}
          onClick={cycleTheme}
          title={`Theme: ${settings.theme}`}
          aria-label={`Switch theme (current: ${settings.theme})`}
        >
          {THEME_LABELS[settings.theme]}
        </button>
        <div class={styles.settingsDivider} />
        <button
          class={styles.settingsBtn}
          data-active={settings.showBackground ? "true" : undefined}
          onClick={() => setSettings({ showBackground: !settings.showBackground })}
          title={settings.showBackground ? "Hide background" : "Show background"}
          aria-label="Toggle background image"
        >
          {settings.showBackground ? "\u25A3" : "\u25A2"}
        </button>
        <div class={styles.settingsDivider} />
        <button
          class={styles.settingsBtn}
          onClick={() => setHelpOpen(true)}
          title="User Guide"
          aria-label="Open user guide"
        >
          ?
        </button>
      </div>

      {/* Help Modal */}
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      {/* Main Content */}
      <div class={styles.container}>
        <div class={styles.card} key={screen.type}>
          {/* Header */}
          <div class={styles.header}>
            <h1 class={styles.title}>{meta.appName}</h1>
            {screen.type !== "pick" && "protocol" in screen && (
              <p class={styles.subtitle}>{screen.protocol.metadata.displayName}</p>
            )}
          </div>

          {/* Breadcrumb */}
          <nav class={`${styles.breadcrumb} no-print`} aria-label="Progress">
            {STEPS.map((label, i) => (
              <span key={label}>
                {i > 0 && <span class={styles.breadcrumbSep}>{" \u203A "}</span>}
                <span
                  class={styles.breadcrumbStep}
                  data-active={i === currentStep ? "true" : undefined}
                  data-done={i < currentStep ? "true" : undefined}
                >
                  {label}
                </span>
              </span>
            ))}
          </nav>

          {/* Screen Content */}
          {screen.type === "pick" && (
            <ProtocolPicker
              protocols={protocols}
              onSelect={(p) => setScreen({ type: "gates", protocol: p })}
            />
          )}

          {screen.type === "gates" && (
            <Gates
              protocol={screen.protocol}
              onPass={(responses) =>
                setScreen({ type: "calc", protocol: screen.protocol, gateResponses: responses })
              }
              onBack={() => setScreen({ type: "pick" })}
            />
          )}

          {screen.type === "calc" && (
            <Calculator
              protocol={screen.protocol}
              gateResponses={screen.gateResponses}
              onResult={(result) =>
                setScreen({ type: "result", protocol: screen.protocol, result })
              }
              onBack={() => setScreen({ type: "gates", protocol: screen.protocol })}
            />
          )}

          {screen.type === "result" && (
            <Result
              protocol={screen.protocol}
              result={screen.result}
              onNewCalculation={() =>
                setScreen({
                  type: "calc",
                  protocol: screen.protocol,
                  gateResponses: screen.result.gateResults.reduce(
                    (acc, g) => ({ ...acc, [g.gateId]: g.response }),
                    {} as Record<string, boolean | string | number>
                  ),
                })
              }
              onStartOver={() => setScreen({ type: "pick" })}
            />
          )}
        </div>
      </div>
    </>
  );
}
