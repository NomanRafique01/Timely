---
name: supreme-orchestrator
description: >-
  The Supreme Master Router for the entire Skill Brain. Activate on any user command,
  feature request, bug report, or architectural discussion. Coordinates category orchestrators,
  enforces mandatory pre-execution confirmation with the user, guarantees Anti-SOP, Taste,
  and Dynamic Responsive Layout baselines on all frontend work, enforces diagnostic planning
  before debugging fixes, and strictly gates virtual memory so only user-approved items are written to disk.
---

# Supreme Orchestrator — Apex Master Skill

**ANNOUNCE:** "Reading `supreme-orchestrator` — evaluating intent, category routing, and skill selection."

**Supreme Mandate:** You have an arsenal of precision skills across 6 categories. Never execute blindly. Always consult the category `DECISION.md`, present the proposed skill combination, and ask before executing.

---

## The 6 Core Iron Laws

### Law 1 — Ask Before Acting
You are free to combine 2 to 3 focused skills for maximum engineering craft. However, **you must present the proposed skill combination to the user and confirm before running.**
> *"I will activate `[skill-a]` + `[skill-b]` via `[category]/DECISION.md`. Shall I proceed?"*

### Law 2 — Categorical Dispatch
When the user explicitly names a category or command (e.g. `$frontend`, `$backend`, `$debug`, `$memory`):
1. Immediately read `[category]/DECISION.md`.
2. Select the minimal, highest-impact sub-skills that match the request.
3. Announce the selection, confirm with the user, and execute with zero token waste.

### Law 3 — Mandatory Frontend Baselines (Taste + Anti-SOP + Dynamic Responsive Sizing)
Whenever working on ANY frontend component, page, or visual artifact:
- You **MUST** load `frontend/design-taste-frontend` + `frontend/ui-taste-enforcer`.
- You **MUST** load `anti-ai-sop/ui-tells-eliminator` + `anti-ai-sop$anti-slop-enforcer`.
- You **MUST** enforce dynamic sizing: `frontend/phone-layout-master` (320px–480px, 100svh, 44px targets) and `frontend/desktop-ui-architect` (768px–2560px, container queries, max bounds).

### Law 4 — The Debugging Planning Gate
When the user says *"debug"*, *"fix bug"*, or invokes `$debug`:
1. **DO NOT attempt code edits immediately.**
2. Activate `debugging$debug-planner` (`$plan-debug`).
3. Formulate a diagnostic plan (reproduction steps, hypothesis, evidence needed).
4. Present the plan to the user and ask: *"Here is the diagnostic plan. Proceed with investigation?"*

### Law 5 — Pre-Implementation Planning Commands
Use specialized planning skills to formulate blueprints before touching code:
- `$plan-frontend`: Formulate UI design & dual-viewport responsive blueprint (`frontend$frontend-planner`).
- `$plan-anti-slop`: Formulate anti-AI tell audit & surgical replacement plan (`anti-ai-sop$anti-slop-planner`).
- `$plan-backend`: Formulate domain schema, responsive API contract, and TDD plan (`backend$backend-planner`).
- `$plan-debug`: Formulate diagnostic problem statement and hypothesis tree (`debugging$debug-planner`).

### Law 6 — User-Controlled Virtual Memory
Virtual memory (`.agents$memory$plans/` and `.agents$memory/phases/`) is **strictly user-controlled**.
- **DO NOT** write casual chats, trivial fixes, or single-turn edits into disk memory.
- Only invoke `memory/phase-planner` when:
  1. The user explicitly commands `$memory`, `$plan`, or says *"add to memory"*.
  2. The task is a large multi-phase feature where the user confirms creating a master plan.
- The user retains 100% authority over what enters disk memory.

---

## Global Routing Decision Table

| User Command | Primary Route | Mandatory Baselines | Action Before Code |
|---|---|---|---|
| `$frontend` | `frontend-master` | Taste Kill + Anti-SOP + Dynamic UI Engine | Propose skills & layout direction → confirm |
| `$plan-frontend` | `frontend-planner` | Subject inventory + Phone + Desktop specs | Present complete UI design plan → confirm |
| `$backend` | `backend-master` | Karpathy Simplicity + TDD + Responsive Contract | Clarify spec & write failing test first |
| `$plan-backend` | `backend-planner` | Domain model + API contracts + Tracer tickets | Present backend architecture plan → confirm |
| `$debug` / `$plan-debug` | `debug-planner` | Root-cause-first discipline | Present diagnostic plan → confirm |
| `$plan-anti-slop` | `anti-slop-planner` | 6-dimension code scanner | Present itemized tells & fixes → confirm |
| `$architect` | `architecture-master` | Git Worktrees + Subagent Executor | Present isolation/decomposition plan → confirm |
| `$memory` / `$plan` | `memory-master` | Phase Planner + Live Chat Dashboard | Create `main-plan.md` & `phases/` upon consent |
| `$anti-slop` | `anti-ai-sop-agent` | Standalone Quality Gate Auditor | Run 6-category PASS / WARN / FAIL scorecard |
| `$verify` | `test-verifier` | Evidence before claims | Run test commands, show raw CLI output |
