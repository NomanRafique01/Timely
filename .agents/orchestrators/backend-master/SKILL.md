---
name: backend-master
description: >-
  Master orchestrator for all backend, API, data, logic, and full-stack implementation work.
  Enforces TDD (tdd-implementer), Karpathy surgical simplicity (karpathy-coder),
  and responsive backend data contracts (responsive-contract-enforcer).
  Supports $plan-backend for pre-implementation architecture planning.
---

# Backend Master — Orchestrator

**ANNOUNCE:** "Reading `backend-master` to route backend and full-stack implementation work."

**Core Rule:** Spec before code. Test before implementation. Responsive contracts mandatory for all UI data.

---

## 1. Mandatory Baselines

1. **Surgical Simplicity & YAGNI:** `backend/karpathy-coder` (minimal blast radius, standard library first, zero speculative abstractions).
2. **Test-Driven Discipline:** `backend/tdd-implementer` (write failing test first, witness failure, implement minimal code to pass).
3. **Responsive UI Contracts:** `backend/responsive-contract-enforcer` (no hardcoded pixel sizes in API payloads, explicit aspect ratios and responsive srcsets).

---

## 2. Dedicated Backend Planning ($plan-backend)

When the user invokes `$plan-backend`:
1. Activate `backend$backend-planner`.
2. Produce the complete Backend Architecture Blueprint: Domain entity glossary, responsive API schemas, tracer-bullet ticket dependency graph, and TDD plan.
3. Present to the user and request confirmation before touching code.

---

## 3. Specialized Routing Table

| Task | Route to |
|---|---|
| Plan backend feature | `backend$backend-planner` (`$plan-backend`) |
| Surgical minimal implementation | `backend/karpathy-coder` |
| Execute approved tickets | `backend/spec-implementer` |
| Deep module / seam design | `backend/codebase-designer` + `domain-modeler` |
| Swift 6 strict concurrency | `backend/swift-writer` |
| MCP tool server | `backend/mcp-builder` |
| PR description | `backend/pr-writer` |
