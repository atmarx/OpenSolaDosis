# Open Sola Dosis

A substance-agnostic clinical calculation tool.  Protocols are declarative JSON — validated at build time, interpreted at runtime, hashed for integrity.  The app is a compiled static SPA with no backend, no user accounts, and no stored data.  Tab close = gone.

## Why This Exists

Clinical calculators are everywhere, but they tend to be opaque (hiding their math), locked to specific substances, or tethered to vendor platforms.  Open Sola Dosis takes a different approach: the protocol *is* the data and the transcript *shows* the work.  Institutions author their own protocols; the engine runs them honestly, repeatably, and auditably — and refuses, out loud, when a protocol's gates or limits say no.

See [docs/origin-story.md](docs/origin-story.md) for the full origin story.

## Status

**Live demo:** <https://opensoladosis.projects.xram.net> — the open-source build with its demo protocols, for anyone curious what a hashed, transcript-showing calculator looks like.  It is not a clinical tool, and the page says so.

**What's real:** the engine.  Expression parser, Decimal.js arithmetic, final-output rounding, gates, lookup tables, constraints, build-time validation and SHA-256 protocol hashing (re-checked in the browser), intake forms, and a copyable calculation record that carries every step.  200+ tests cover the engine, the build checks, two rounds of red-team regressions, and every protocol's test vectors.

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
- **Decimal arithmetic everywhere.**  [Decimal.js](https://github.com/MikeMcl/decimal.js/) handles all numeric computation.  Inputs reach the engine as the literal text you typed and are parsed straight to Decimal; unit factors are exact definitions.
- **Custom expression parser.**  A recursive descent parser evaluates protocol expressions — no third-party eval libraries.
- **Round once, at the end.**  Unrounded intermediates, rounding only on final output, with the mode specified per-step.  Limits are checked against the rounded value — the one you'd actually measure out.
- **Content-hashed protocols.**  SHA-256 over deterministic serialization, computed at build time and re-checked in the browser before a protocol can be used.  What you hash is what you run.
- **Show the work, all of it.**  The copied record carries gate answers, unit conversions, every step with its substituted values, every limit check, the full protocol hash, and the engine version.
- **Git as lifecycle manager.**  Draft → Validated → Confirmed → Retired, all via branches and merges.

## Demo Protocols

The open-source distribution ships with three demo protocols that together exercise every engine feature:

| Protocol | Exercises |
|---|---|
| **Grape Juice (Oral)** | Gates (boolean + attestation), unit conversion, conditional branching, warning + hard stop constraints |
| **Pomegranate Juice (Oral)** | numberCompare gate, integer fields, division, age-based adjustment, increment rounding, warning constraints |
| **Moonberry Cordial (Oral)** | Tiered lookup (18 tiers), two-potency conversion, a right-nested divisor, hard stop + warning constraints, micro-tier edge cases |

All three are fictional and flagged `"demonstration": true`.  A real protocol has to cite its references and evidence basis or the build refuses it.

Each protocol includes test vectors that run during the build.  There's also one intake form (**Juice Request Intake**) under the Forms tab.

### The demo notice

`meta.json` holds per-deployment branding.  Its `notice` field renders a banner above every screen (and on printouts) — in this repo it says the tool is a demonstration, not for clinical use.  An institution running its own validated protocols can set it to `""` to hide it, or to its own wording.

## Quick Start

```bash
npm install
npm test          # engine, build checks, red-team regressions, protocol vectors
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
| [Regulatory Guidance](reports/regulatory-guidance-clinical-calculators.md) | When a dose calculator is (and isn't) a medical device, audit records, arithmetic and input safety, validation, and what our own red team found |
| [November 2026 review](reports/review-2026-11/) | The evidence trail behind the guidance: primary-source citation check, clinical literature, red-team reports |

## Regulatory Posture

The engine is built so that a protocol *can* meet FDA's four Non-Device CDS criteria: every recommendation shows its basis, its inputs, and its arithmetic.  Whether a given deployment does is decided by the protocol, not the engine — who the intended users are (health care professionals, not patients or caregivers), whether it's used for time-critical decisions, and whether the protocol cites where its numbers come from.  Outside the US, dose calculators are generally medical devices (EU MDCG 2019-11, UK MHRA).  The tool stores nothing, but copy, print, and export do carry what you entered.  See the [regulatory guidance](reports/regulatory-guidance-clinical-calculators.md) for the full analysis.  None of this is legal advice.

## Disclaimers

- **This is not medical software.**  The demo protocols exist to exercise the engine.  Their numbers are not medical guidance.
- **No clinical protocols are included.**  Institutions must author, validate, and take responsibility for their own protocols.
- **No warranty.**  See the [LICENSE](LICENSE) for details.
- **The protocol decides; the clinician judges.**  The engine evaluates what a protocol defines — including gates that refuse to calculate and limits that withhold a result — and shows its work.  Whoever authors a protocol owns what it says.  Clinical judgment remains with the clinician.

## Tech Stack

TypeScript (strict), Vite 8, Preact 11, Decimal.js, Zod 4, CSS Modules, Vitest.  ~3,900 lines of non-test source.  ~35.5 KB gzipped JS bundle.

## Built With AI

This project was designed, directed, and reviewed by a human — and substantially implemented by Claude (Anthropic).  The specification, architecture, and every design decision are human-authored.  The TypeScript implementation, tests, and protocol definitions were written through iterative human-AI collaboration using Claude Code.

We believe in showing the seams.  If you're curious about what that collaboration looks like in practice, the [origin story](docs/origin-story.md) and commit history tell the whole tale.

The November 2026 review was AI-heavy on purpose: research agents checked every regulatory claim against primary sources and gathered the clinical literature, and an AI red-team agent (Vex) attacked the engine and the argument until both gave.  The regulatory guidance was redrafted from that work with Claude and reviewed against the sources.  The [review folder](reports/review-2026-11/) has all of it.

## License

[GNU Affero General Public License v3.0](LICENSE)

Free to use, modify, and distribute.  If you host a modified version as a network service, you must make the source available under the same license.
