# OpenSolaDosis

Substance-agnostic clinical calculation tool. Compiled static SPA, no backend.

## Environment

- Running inside VSCodium flatpak (`com.vscodium.codium`)
- **Node ≥26 required** (`engines` in package.json).  CI and the Docker build use `node:26.13.1-alpine` — that's the reference toolchain.
- Older local Nodes (flatpak 20.x, Debian 20.x) are below the floor.  Run installs, builds, and tests under Node 26 — e.g. `docker run --rm -v "$PWD":/src:ro node:26.13.1-alpine sh -c 'cp -r /src /app && cd /app && rm -rf node_modules && npm ci && npm test && npm run build'`
- Never use Debian's npm 9.2 for installs — it crashes on this lockfile (arborist `edgesOut`).
- Use `flatpak-spawn --host` for the Vite dev server so the host browser can reach it
- npm scripts should account for this: `"dev": "npx vite --host"` run via `flatpak-spawn --host`

## Tech Stack

TypeScript (strict), Vite, Vitest, Preact, Decimal.js, Zod, CSS Modules, custom expression parser.

## Key Architecture Decisions

- **Option C**: Validate protocols at build time, interpret at runtime. What you hash is what you run.
- **Protocols are JSON data**, not code. The engine is generic and substance-agnostic.
- **Decimal.js** for all numeric computation (`src/engine/decimal.ts`: 40-digit precision, settled to 30 before rounding/compare/display). UI passes raw input strings; `toDecimal` parses strict decimal literals only.
- **Custom recursive descent parser** for expressions. No third-party expression libs (expr-eval has CVE-2025-12735).
- **Git-as-lifecycle**: Draft = branch, Validated = CI passes, Confirmed = merged to main, Retired = removed.
- **Test vectors are separate from protocols** — they validate behavior but don't affect the protocol hash.
- **SHA-256 content hash**: deterministic serialization (sorted keys, no whitespace) of the protocol JSON.
- **Round once, at the end**: unrounded intermediates in calculations, rounding only on final output; constraints check the rounded output.  (Don't cite USP <1160> for the rounding rule — USP's rounding rules are General Notices 7.20.)
- **Strict inputs everywhere**: protocol/vector/form JSON goes through `parseStrictJson` (dup keys, >15 sig digits, non-NFC, bidi, `__proto__`); Zod schemas are strict; `build/semantics.ts` checks references in every branch.
- **Red-team regressions** live in `src/engine/redteam.test.ts`, `build/semantics.test.ts`, `src/engine/strict-json.test.ts`, `src/engine/record.test.ts`.  Bump `ENGINE_VERSION` (`src/engine/version.ts`) with package.json — a test enforces it.

## Project Layout

- `SPEC.md` — full build-ready specification
- `reports/` — regulatory guidance and research (`reports/review-2026-11/` is the evidence trail for the Nov 2026 rewrite)
- `protocols/` — protocol JSON files + test vectors
- `src/engine/` — expression parser, calculation engine, types, schemas
- `src/ui/` — Preact components (4 screens: select → configure → review → result)
- `build/` — build-time validation (`validate.ts`), semantic checks (`semantics.ts`), vector runs, hashing, registry emission
