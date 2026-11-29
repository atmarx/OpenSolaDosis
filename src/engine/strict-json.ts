/**
 * Strict JSON pre-flight for protocol files.
 *
 * JSON.parse quietly accepts two things that make a reviewer read something
 * different from what runs:
 *
 *   1. Duplicate keys.  The last one wins, so a trailing `"constraints": []`
 *      wipes every hard stop while the file still shows them higher up.
 *   2. Numbers with more significant digits than a double can hold.  They
 *      are silently rounded before Decimal ever sees them.
 *
 * This scanner walks the raw text once and reports both, with line numbers.
 * It does not build values; JSON.parse still does that afterwards.
 */

export interface StrictJsonIssue {
  line: number;
  message: string;
}

/** Doubles hold 15 significant decimal digits reliably. */
const MAX_SAFE_SIG_DIGITS = 15;

export function strictJsonIssues(text: string): StrictJsonIssue[] {
  const issues: StrictJsonIssue[] = [];
  let i = 0;
  let line = 1;

  const ws = () => {
    while (i < text.length) {
      const c = text[i];
      if (c === "\n") { line++; i++; }
      else if (c === " " || c === "\t" || c === "\r") i++;
      else break;
    }
  };

  const fail = (msg: string): never => {
    throw Object.assign(new Error(msg), { line });
  };

  const str = (): string => {
    // text[i] === '"'
    i++;
    let out = "";
    while (i < text.length) {
      const c = text[i];
      if (c === '"') { i++; return out; }
      if (c === "\\") {
        const n = text[i + 1];
        if (n === "u") {
          out += String.fromCharCode(parseInt(text.slice(i + 2, i + 6), 16));
          i += 6;
        } else {
          out += ({ n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" } as Record<string, string>)[n] ?? n;
          i += 2;
        }
        continue;
      }
      if (c === "\n") line++;
      out += c;
      i++;
    }
    return fail("unterminated string");
  };

  const num = () => {
    const m = /^-?(\d+)(?:\.(\d+))?(?:[eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) fail(`unexpected character '${text[i]}'`);
    const digits = (m![1] + (m![2] ?? "")).replace(/^0+/, "").replace(/0+$/, "");
    if (digits.length > MAX_SAFE_SIG_DIGITS) {
      issues.push({
        line,
        message: `number ${m![0]} has ${digits.length} significant digits; JSON numbers lose precision past ${MAX_SAFE_SIG_DIGITS}`,
      });
    }
    i += m![0].length;
  };

  const value = (path: string): void => {
    ws();
    const c = text[i];
    if (c === "{") {
      i++;
      const seen = new Map<string, number>();
      ws();
      if (text[i] === "}") { i++; return; }
      for (;;) {
        ws();
        if (text[i] !== '"') fail("expected object key");
        const keyLine = line;
        const key = str();
        if (seen.has(key)) {
          issues.push({
            line: keyLine,
            message: `duplicate key '${key}' in ${path || "root"} (first on line ${seen.get(key)}); JSON.parse would silently keep only the last`,
          });
        } else {
          seen.set(key, keyLine);
        }
        ws();
        if (text[i] !== ":") fail("expected ':'");
        i++;
        value(path ? `${path}.${key}` : key);
        ws();
        if (text[i] === ",") { i++; continue; }
        if (text[i] === "}") { i++; return; }
        fail("expected ',' or '}'");
      }
    } else if (c === "[") {
      i++;
      ws();
      if (text[i] === "]") { i++; return; }
      for (let idx = 0; ; idx++) {
        value(`${path}[${idx}]`);
        ws();
        if (text[i] === ",") { i++; continue; }
        if (text[i] === "]") { i++; return; }
        fail("expected ',' or ']'");
      }
    } else if (c === '"') {
      str();
    } else if (text.startsWith("true", i)) {
      i += 4;
    } else if (text.startsWith("false", i)) {
      i += 5;
    } else if (text.startsWith("null", i)) {
      i += 4;
    } else {
      num();
    }
  };

  try {
    value("");
    ws();
    if (i < text.length) fail("trailing content after JSON value");
  } catch (e) {
    const err = e as Error & { line?: number };
    issues.push({ line: err.line ?? line, message: err.message });
  }
  return issues;
}

/** Parse, refusing duplicate keys and over-precise numbers. */
export function parseStrictJson(text: string, source: string): unknown {
  const issues = strictJsonIssues(text);
  if (issues.length > 0) {
    throw new Error(
      `Strict JSON check failed for ${source}:\n${issues.map((x) => `  - line ${x.line}: ${x.message}`).join("\n")}`
    );
  }
  return JSON.parse(text);
}
