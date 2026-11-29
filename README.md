# Open Sola Dosis

A substance-agnostic clinical calculation tool.  Protocols are declarative JSON — validated at build time, interpreted at runtime, hashed for integrity.  The app is a compiled static SPA with no backend, no user accounts, and no stored data.  Tab close = gone.

## Why This Exists

Clinical calculators are everywhere, but they tend to be opaque (hiding their math), locked to specific substances, or tethered to vendor platforms.  Open Sola Dosis takes a different approach: the protocol *is* the data, the transcript *shows* the work, and the tool itself makes no clinical decisions.  Institutions author their own protocols; the engine just runs them honestly, repeatably, and auditably.

See [docs/origin-story.md](docs/origin-story.md) for the full origin story.

## Status

**Live demo:** <https://opensoladosis.projects.xram.net> — the open-source build with its demo protocols, for anyone curious what a hashed, transcript-showing calculator looks like.  It is not a clinical tool, and the page says so.

**What's real:** the engine.  Expression parser, Decimal.js arithmetic, USP \<1160\> rounding, gates, lookup tables, constraints, build-time validation and SHA-256 protocol hashing, intake forms, printable transcripts.  136 tests cover the engine and every protocol's test vectors.

**What isn't yet:** a clinic.  No institution runs it against protocols of its own.  The first real adaptation is waiting on a clinical partner — until then, everything you can select is a demo.

## Where It Runs

| Environment | URL | How it gets there |
|---|---|---|
| **Production** (public demo) | <https://opensoladosis.projects.xram.net> | Push a `v*` tag.  CI tests and builds, publishes `git.dev.xram.net/atmarx/opensoladosis:<tag>`, then `scripts/deploy-production.sh` pins that tag on the droplet behind its shared Caddy. |
| **Staging** (homelab) | <https://opensoladosis.dev.xram.net> | Every push to `main` rebuilds it (`compose.yml` + `compose.staging.yml`). |

CI is Woodpecker (`.woodpecker.yml`).  Tests gate both paths — a red test never ships.  To release:

```bash
git tag v0.1.1 && git push origin v0.1.1
```

Source of truth is the Gitea repo; [GitHub](https://github.com/atmarx/OpenSolaDosis) is a mirror, updated by hand.

## How It Works

```
Protocol JSON  →  Build-time validation  →  Static SPA bundle
                  (schema + semantics       (no server, no runtime
                   + test vectors            protocol loading)
                   + SHA-256 hash)

User selects protocol  →  Safety gates  →  Calculator  →  Results + transcript
                          (must pass        (dynamic       (copy-ready summary,
                           before math)      form from      full audit trail,
                                             protocol)      constraint checks)
```

**Four screens, one direction:**  Pick a protocol → pass its safety gates → enter values → get results with a complete calculation transcript.

## Key Design Decisions

- **Protocols are data, not code.**  JSON files define fields, gates, steps, and constraints.  The engine is generic.
- **Decimal arithmetic everywhere.**  [Decimal.js](https://github.com/MikeMcl/decimal.js/) handles all numeric computation.  No native floats touch clinical values.
- **Custom expression parser.**  A recursive descent parser evaluates protocol expressions — no third-party eval libraries.
- **Rounding per USP \<1160\>.**  Unrounded intermediates, rounding only on final output, with the mode specified per-step.
- **Content-hashed protocols.**  SHA-256 over deterministic serialization.  What you hash is what you run.
- **Git as lifecycle manager.**  Draft → Validated → Confirmed → Retired, all via branches and merges.

## Demo Protocols

The open-source distribution ships with three demo protocols that together exercise every engine feature:

| Protocol | Exercises |
|---|---|
| **Grape Juice (Oral)** | Gates (boolean + attestation), unit conversion, conditional branching, warning + hard stop constraints |
| **Pomegranate Juice (Oral)** | Lookup tables, age-based adjustments, multi-serving calculations |
| **Dragon's Breath (Oral)** | Tiered lookup (18 tiers), two-potency conversion, hard stop constraint, microdosing edge cases |

Each protocol includes test vectors that run during the build.  There's also one intake form (**Juice Request Intake**) under the Forms tab.

### The demo notice

`meta.json` holds per-deployment branding.  Its `notice` field renders a banner above every screen (and on printouts) — in this repo it says the tool is a demonstration, not for clinical use.  An institution running its own validated protocols can set it to `""` to hide it, or to its own wording.

## Quick Start

```bash
npm install
npm test          # 136 tests — engine + protocol test vectors
npm run build     # validate → typecheck → bundle
npm run dev       # dev server with hot reload
```

Needs Node 26 or newer (current LTS; CI and the Docker build pin `node:26.13.1-alpine`).  The production build emits a static bundle to `dist/` — serve it with any web server.  The `Dockerfile` builds it and serves it from nginx on port 3000; that's the image CI ships.

## Documentation

| Document | What It Covers |
|---|---|
| [User Guide](docs/user-guide.md) | The four screens, settings, printing, understanding transcripts |
| [Developer Guide](docs/dev-guide.md) | Protocol JSON structure, field types, gates, steps, constraints, test vectors, deployment |
| [Specification](SPEC.md) | Full technical spec — architecture, data model, expression engine, build pipeline, UX flow |
| [Regulatory Guidance](reports/regulatory-guidance-clinical-calculators.md) | FDA CDS classification analysis, audit trail design, floating-point safety, validation standards |

## Regulatory Posture

Open Sola Dosis is designed to qualify as **Non-Device Clinical Decision Support** under the FDA's 2026 CDS Guidance by satisfying all four Cures Act criteria.  The stateless architecture keeps it outside HIPAA, 21 CFR Part 11, and EPCS scope.  See the [regulatory guidance report](reports/regulatory-guidance-clinical-calculators.md) for the full analysis.

## Disclaimers

- **This is not medical software.**  The demo protocols exist to exercise the engine.  Their numbers are not medical guidance.
- **No clinical protocols are included.**  Institutions must author, validate, and take responsibility for their own protocols.
- **No warranty.**  See the [LICENSE](LICENSE) for details.
- **The tool makes no clinical decisions.**  It evaluates expressions defined in protocol JSON and shows its work.  Clinical judgment remains with the clinician.

## Tech Stack

TypeScript (strict), Vite 8, Preact 11, Decimal.js, Zod 4, CSS Modules, Vitest.  ~3,900 lines of non-test source.  ~35.5 KB gzipped JS bundle.

## Built With AI

This project was designed, directed, and reviewed by a human — and substantially implemented by Claude (Anthropic).  The specification, architecture, regulatory analysis, and every design decision are human-authored.  The TypeScript implementation, tests, and protocol definitions were written through iterative human-AI collaboration using Claude Code.

We believe in showing the seams.  If you're curious about what that collaboration looks like in practice, the [origin story](docs/origin-story.md) and commit history tell the whole tale.

## License

[GNU Affero General Public License v3.0](LICENSE)

Free to use, modify, and distribute.  If you host a modified version as a network service, you must make the source available under the same license.
