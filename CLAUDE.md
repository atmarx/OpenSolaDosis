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
