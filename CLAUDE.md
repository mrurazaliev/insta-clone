# instagram

Monorepo. Each package's own commands are in `packages` of `workflow.config.json`. Backend and contract first, then the frontend (ADR-0028).
Type: monorepo · base branch: `main` · client-facing language: `ru`.
The flow (idea → TZ → spec → plan → build → verify → archive) lives in the `aw` plugin; see `docs/WORKFLOW.md`.

## Commands
Source of truth is `workflow.config.json`, not this file.
- (none yet — fill `commands` in workflow.config.json)

## Hard rules (and why)
- Never edit `workflow.config.json`, `.env*`, `dist/`, `docs/WORKFLOW.md` by hand — config is the user's decision, the rest is secret or generated.
- Code is written only on a `work/…` or `fix/…` branch with an approved plan — otherwise the approval is bypassed.
- The shell follows the same gates as the edit tools — going around them with `sed`, a redirect or a script is detected and reported.
- Never approve a spec, plan or TZ on the user's behalf — only the user approves.
- Never invent business rules or answers for the client; ask, or mark `[ASSUMPTION]` — a guess in the TZ becomes a bug later.
- Secrets live in environment variables; `.mcp.json` and settings hold `${ENV_VAR}` references only.
- Every behaviour change has a test named `[NNN-ACn] …` — evidence is checked by ID.
- Do not push, merge or change GitHub settings without an explicit "go".

## One workflow at a time
In this project the `aw` commands own specs, plans, implementation order and review. Don't start another plugin's version of
those steps (for example Superpowers' brainstorming, writing-plans, executing-plans or subagent-driven-development, or a
separate spec or ticket flow): two plans for one feature contradict each other. Debugging, design and library skills are fine.

## Where to find what
- Current state: `PROGRESS.md` and `changes/NNN-*/` (spec.md, plan.md, evidence.md).
- Client requirements: `tz/TZ.md`, `tz/features.md`, `tz/discovery.md`; raw client input in `tz/inputs/`.
- Truth about the system: `specs/<capability>.md`. Why something was decided: `docs/adr/`.
- Finished changes: `changes/archive/` (grep only).
- Area-specific rules: a `CLAUDE.md` inside that folder.

## Compact instructions
When compacting, keep: the active change (NNN and its status), the current task (Tn) and its ACs, the failing tests and
their output lines, and the decisions made this session (with the reason). Drop file dumps and exploration logs.
