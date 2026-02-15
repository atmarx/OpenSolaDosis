# OpenSolaDosis

Substance-agnostic clinical calculation tool. Compiled static SPA, no backend.

## Environment

- Running inside VSCodium flatpak (`com.vscodium.codium`)
- Flatpak has Node 20.18.2 / npm 10.8.2 — sufficient for Vite/Vitest
- Host has Node 25.6.1 / npm 11.10.0
- Use flatpak Node for installs, builds, and tests (files live in the sandbox)
- Use `flatpak-spawn --host` for the Vite dev server so the host browser can reach it
- npm scripts should account for this: `"dev": "npx vite --host"` run via `flatpak-spawn --host`

## Tech Stack

TypeScript (strict), Vite, Vitest, Preact, Decimal.js, Zod, CSS Modules, custom expression parser.

## Key Architecture Decisions

- **Option C**: Validate protocols at build time, interpret at runtime. What you hash is what you run.
- **Protocols are JSON data**, not code. The engine is generic and substance-agnostic.
- **Decimal.js** for all numeric computation. No native floats touch clinical values. Construct from strings.
- **Custom recursive descent parser** for expressions. No third-party expression libs (expr-eval has CVE-2025-12735).
- **Git-as-lifecycle**: Draft = branch, Validated = CI passes, Confirmed = merged to main, Retired = removed.
- **Test vectors are separate from protocols** — they validate behavior but don't affect the protocol hash.
- **SHA-256 content hash**: deterministic serialization (sorted keys, no whitespace) of the protocol JSON.
- **USP <1160> rounding**: unrounded intermediates in calculations, rounding only on final output.

## Project Layout

- `SPEC.md` — full build-ready specification
- `reports/` — regulatory guidance and research
- `protocols/` — protocol JSON files + test vectors
- `src/engine/` — expression parser, calculation engine, types, schemas
- `src/ui/` — Preact components (4 screens: select → configure → review → result)
- `src/build/` — build-time protocol validation, hashing, emission
