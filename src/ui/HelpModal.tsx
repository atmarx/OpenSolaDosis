import { useEffect, useRef } from "preact/hooks";
import styles from "./HelpModal.module.css";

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
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>The Four Screens</h3>

            <h4>1. Protocol Picker</h4>
            <p>Select the protocol for your calculation. Each card shows the name, route,
              description, and jurisdiction tags.</p>

            <h4>2. Safety Gates</h4>
            <p>Before any calculation can happen, you must pass the protocol's safety gates:</p>
            <ul>
              <li><strong>Checkbox</strong> — confirm a yes/no condition. Check the box to pass.</li>
              <li><strong>Attestation</strong> — type an exact phrase to confirm. Case-sensitive.</li>
              <li><strong>Number check</strong> — enter a numeric value that must satisfy a condition.</li>
            </ul>
            <p>Gates marked as blockers must all pass before you can proceed.</p>

            <h4>3. Calculator</h4>
            <p>Enter the values required by the protocol. Field types include number, integer,
              boolean, enum, and string. If a field supports multiple units (e.g., kg or lb), use the
              unit dropdown — the engine converts automatically.</p>

            <h4>4. Results</h4>
            <p>The result screen shows a copy-ready summary, warnings, hard stops, constraint check
              details, and a full calculation transcript.</p>
            <ul>
              <li><strong>Copy Summary</strong> — copies the summary to your clipboard</li>
              <li><strong>Export JSON</strong> — downloads the full result as a JSON file</li>
              <li><strong>New Calculation</strong> — reuse the same protocol and gates</li>
              <li><strong>Change Protocol</strong> — return to the protocol picker</li>
            </ul>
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
            <p><strong>Warnings</strong> (amber banner) — a caution threshold was exceeded. The
              summary can still be copied. Use clinical judgment.</p>
            <p><strong>Hard stops</strong> (red banner) — a safety maximum was exceeded. Copy is
              disabled. Do not use the calculated values.</p>
          </section>

          <hr class={styles.hr} />

          <section>
            <h3>Calculation Transcript</h3>
            <p>The transcript is the audit trail. It shows every formula, substituted value,
              computed result, rounding decision, and branch taken. A clinician reading only the
              transcript should be able to independently verify the calculation.</p>
            <p>The engine follows USP &lt;1160&gt; principles: intermediate calculations use full
              decimal precision, and rounding is applied only to final output values.</p>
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
        </div>
      </div>
    </dialog>
  );
}
