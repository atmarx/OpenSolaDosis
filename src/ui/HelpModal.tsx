import { useEffect, useRef } from "preact/hooks";
import meta from "../../meta.json";
import styles from "./HelpModal.module.css";

const REGULATORY_DOC_URL =
  "https://github.com/atmarx/OpenSolaDosis/blob/main/reports/regulatory-guidance-clinical-calculators.md";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const handleClose = () => onClose();
    el.addEventListener("close", handleClose);
    return () => el.removeEventListener("close", handleClose);
  }, [onClose]);

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === dialogRef.current) onClose();
  };

  return (
    <dialog ref={dialogRef} class={styles.dialog} onClick={handleBackdropClick}>
      <div class={styles.content}>
        <div class={styles.header}>
          <h2 class={styles.title}>User Guide</h2>
          <button class={styles.closeBtn} onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        <div class={styles.body}>
          <section>
            <h3>Overview</h3>
            <p>
              Open Sola Dosis runs entirely in your browser. It stores <strong>no data</strong> — no
              patient information, no session history, no user accounts. Every calculation exists only
              in memory until you close the tab. Results are copied to your clipboard or exported as
              JSON for pasting into your records system.
            </p>
            <p>
              The application is protocol-driven: each calculation follows a pre-defined, validated
              protocol that specifies safety gates, input fields, computation steps, and output
              constraints. Protocols are compiled into the app at build time and cannot be modified at
              runtime.
            </p>
            {meta.notice && (
              <p>
                <strong>{meta.notice}</strong>
              </p>
            )}
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>The Four Screens</h3>

            <h4>1. Protocol Picker</h4>
            <p>Select the protocol for your calculation. Each card shows the name, route, version,
              jurisdiction tags, and description.  The app re-checks each protocol's hash in your
              browser and refuses one that doesn't match its build.  On plain HTTP it can't check,
              and the card says <strong>unverified</strong>.</p>

            <h4>2. Safety Gates</h4>
            <p>Before any calculation can happen, you must pass the protocol's safety gates:</p>
            <ul>
              <li><strong>Yes/No</strong> — answer the statement literally.  Some gates pass on No.</li>
              <li><strong>Attestation</strong> — type an exact phrase to confirm. Case-sensitive.</li>
              <li><strong>Number check</strong> — enter a value, in the unit shown, that must satisfy a
                condition.  It's re-checked against the value you finally calculate with.</li>
            </ul>
            <p>Gates marked as blockers must all pass before you can proceed.</p>

            <h4>3. Calculator</h4>
            <p>Enter the values required by the protocol.  Type numbers as plain decimals with a
              period (<code>70.5</code>) — commas and exponents are refused.  If a field supports
              multiple units (e.g., kg or lb), use the unit dropdown — the engine converts exactly and
              records the conversion.  Limits are checked when you click Calculate.</p>

            <h4>4. Results</h4>
            <p>The result screen shows the calculation record, warnings, hard stops, constraint check
              details, and a full calculation transcript.</p>
            <ul>
              <li><strong>Copy Record</strong> — copies the full record: gates, unit conversions,
                every step with substituted values and rounding, checks, protocol hash, engine
                version, and record ID</li>
              <li><strong>Export JSON</strong> — downloads the full result as a JSON file</li>
              <li><strong>New Calculation</strong> — back to the gates for the same protocol; every
                gate is asked again</li>
              <li><strong>Change Protocol</strong> — return to the protocol picker</li>
            </ul>
            <p>Copy, print, and export put what you entered outside this tab.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Intake Forms</h3>
            <p>
              In addition to calculation protocols, the app supports <strong>intake forms</strong> —
              structured questionnaires that practitioners fill out with clients. Forms produce a
              copy-pastable text summary for clinical notes.
            </p>
            <p>
              Forms follow a simpler three-screen flow:
            </p>

            <h4>1. Select</h4>
            <p>Use the <strong>Forms</strong> tab on the picker screen to choose a form.</p>

            <h4>2. Fill Out</h4>
            <p>Complete the form's sections. Fields work the same as protocol inputs (text, numbers,
              dropdowns, etc.). Required fields must be filled before you can generate the summary.</p>

            <h4>3. Output</h4>
            <p>Review the generated summary text. Use <strong>Copy Summary</strong> to paste into your
              records system, or <strong>Export JSON</strong> for structured data. You can go back to
              edit responses without losing your entries.</p>

            <p>Unlike protocols, intake forms involve <strong>no calculations, safety gates, or
              constraints</strong> — they are purely data-collection tools.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Warnings and Hard Stops</h3>
            <p><strong>Warnings</strong> (amber banner) — a caution threshold was crossed. The
              record copies normally. Use clinical judgment.</p>
            <p><strong>Hard stops</strong> (red banner) — a safety limit was crossed. Do not use the
              calculated values.  The outputs are withheld in the record; the work stays visible.
              The button reads <strong>Copy Hard-Stop Record</strong> and copies the record of the
              refusal.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Calculation Transcript</h3>
            <p>The transcript is the audit trail. It shows every formula, substituted value,
              computed result, rounding decision, and branch taken. A clinician reading only the
              transcript should be able to independently verify the calculation.</p>
            <p>Unrounded intermediates, rounding only on final output: intermediate calculations
              use full decimal precision, and only output values are rounded, as the protocol
              specifies.  Limits are checked against the rounded output.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Settings</h3>
            <ul>
              <li><strong>Theme toggle</strong> — cycles between Light, Dark, and System</li>
              <li><strong>Background toggle</strong> — show or hide the decorative background</li>
              <li><strong>Help [?]</strong> — opens this guide</li>
            </ul>
            <p>Settings persist via localStorage. No data is sent anywhere.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Printing</h3>
            <p>Use your browser's print function (Ctrl+P / Cmd+P) from the result screen. Navigation,
              buttons, settings, and the background are automatically hidden.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Data Privacy</h3>
            <ul>
              <li>No data leaves your browser</li>
              <li>No cookies, analytics, or telemetry</li>
              <li>No server-side components</li>
              <li>Closing the tab destroys all calculation data</li>
              <li>The only persistent data is your theme/background preference</li>
            </ul>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Is This a Medical Device?</h3>
            <p>Often, yes — it depends on who uses it, for what, and where.  Dose calculators are
              generally medical devices in the EU and UK, and in the US they fall outside FDA's
              device definition only under narrow conditions.  The{" "}
              <a href={REGULATORY_DOC_URL} target="_blank" rel="noopener noreferrer">regulatory
              guidance</a> walks through it, including what our own red team found in this
              engine.  Not legal advice.</p>
          </section>
        </div>
      </div>
    </dialog>
  );
}
