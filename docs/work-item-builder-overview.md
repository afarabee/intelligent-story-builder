# Work Item Builder — Overview

**Author:** Aimee Farabee
**Last updated:** 2026-05-24
**Status:** Working prototype on `feature/epic-builder` branch of `afarabee/intelligent-story-builder`

A snapshot of what we're building, who it serves, how it works end-to-end, and what's actually live vs. still on the list.

---

## Product intent

Turn raw stakeholder requirements into developer-ready work items at the right granularity — without the PM doing every step by hand.

The pain it solves at ECC specifically:
- A pile of 400+ requirements gathered from working sessions
- A January 1, 2027 MVP deadline with limited dev capacity
- Scope is the only remaining lever
- Brenda (COO) signs off on Ring decisions; Mihai and Amy need DOR-passing stories
- The path from raw reqs → signed-off PRD → features → stories is currently manual Excel + Word + email

The tool's value-add isn't generating prose. Prose is templating. The value-add is:
- **Cleavage-first feature decomposition** — group reqs so the COO can cut whole features cleanly, not "47 individual reqs"
- **Anomaly detection** — placement errors, cross-epic duplicates, missing/orphan references caught before they reach the COO
- **DOR enforcement** — Epic, Feature, and Story can't move forward until checklist passes
- **End-to-end traceability** — every Story links back to its Feature, every Feature to its Epic, every artifact to its REQ catalog row

---

## Users

| Role | Relationship to the tool |
|---|---|
| **Aimee Farabee** (Director of Product, ECC) | Primary user. Drives every workflow. |
| **Brenda Szumski** (COO) | Signs off on Epic-at-DOR. Reviews scope cut menu. Works on exported docx — does NOT use the tool directly. |
| **Mihai Fonoage** (CTO) | Receives feature decompositions + DOR-passing stories. Provides technical input on briefs. Does NOT use the tool directly today. |
| **Amy Youngblood** (Senior Lead Engineer) | Receives DOR-passing stories. Does NOT use the tool directly today. |
| **Other PMs** (future) | The tool is single-tenant for v1 but designed to scale to a multi-PM team. |

v1 is built for Aimee. Brenda interacts with artifacts (docx exports), not the tool.

---

## End-to-end pipeline

```
Raw stakeholder requirements
        ↓
   /builder
   (type chooser: Epic | Feature | Story)
        ↓
   ┌────────────────┬──────────────────┬───────────────────┐
   ↓                ↓                  ↓
 Epic mode      Feature mode      Story mode
   ↓                ↓                  ↓
Epic at DOR     Feature spec       User stories
   ↓                ↓                  ↓
Brenda signoff  Decompose →        DOR + 5-dim eval
(outside tool)  Stories               (existing ISB)
   ↓                ↓                  ↓
Feature         User stories      [future: Jira push]
decomposition   (via ISB)
   ↓
User stories
(via ISB)
```

Brenda signoff happens **outside the system** on the exported docx. Tool stores signoff date + status only.

[Future, post-Infosec] Stories push to Jira.

---

## Three modes

### Mode 1: Epic

| | |
|---|---|
| Input | Epic Ring Decision Brief (paste or upload .docx/.md/.txt) |
| Output | Epic at DOR (markdown view, future docx export) + Feature decomposition table + Scope cut menu + Anomalies + Blockers |
| Used when | PM has a complete requirements set with Ring decisions and needs the full PRD + feature breakdown |
| Signoff gate | Brenda signs the exported docx; tool records date + status |

### Mode 2: Feature

| | |
|---|---|
| Input | Raw requirements for a single feature (paste or upload) + optional parent Epic from picker |
| Output | Single Feature spec (name, REQs, acceptance criteria, personas, T-shirt size, cleavage class) + DOR check + "Decompose into User Stories" handoff button |
| Used when | PM has a focused capability and wants a spec without going through full Epic decomposition |
| Safety | Warns "this may be more than one feature" if input clearly spans multiple features (LLM-flagged OR > 12 reqs) |

### Mode 3: Story

| | |
|---|---|
| Input | Optional raw context (paste or upload) — passes through to existing ISB |
| Output | User stories via existing Intelligent Story Builder flow (DoR gate + 5-dim eval + auto-repair) |
| Used when | PM has a user need / role-goal-benefit clarity |
| Notes | Both entry points stay: existing structured form (role/goal/benefit) AND new raw-text passthrough |

---

## Data model

**Today:** Session-local React state. Refresh = lose everything. No Supabase tables for Epic / Feature / Requirement yet.

**Planned** (per spec):

| Table | Purpose |
|---|---|
| `sb_epics` | Epic metadata, DOR status, signoff state (date + status only — no signature) |
| `sb_features` | Feature with FK to epic, cleavage class (Core/Enhanced/Cuttable/Partial), DOR status |
| `sb_requirements` | Catalog row mirror: REQ ID, capability, ring, must/nice tag, theme, owning epic, workflow step |
| `sb_epic_requirements` | M:M epic ↔ reqs (handles cross-epic imports as dependencies, not owners) |
| `sb_feature_requirements` | M:M feature ↔ reqs (handles placement within an epic) |
| `sb_stories` (extend existing) | Add `feature_id` FK so stories tie back to their parent Feature |

**Hierarchy:** Epic (1) → Features (many) → Stories (many). Requirements belong to one *owning* Epic and zero-or-more *Features* within that Epic.

**Catalog source of truth:** Bootstrap `sb_requirements` from a snapshot of `ETHOS-Requirements-Catalog_ring1-sizing-done.xlsx`. From ingest forward, the tool is the source of truth — new requirements get added directly in-tool, not back to the xlsx.

---

## Definition of Ready rubrics

### Epic at DOR (10 criteria)
1. Goal and non-goals explicit
2. All personas with needs statements
3. End-to-end workflow described
4. Detailed user journey for the primary persona's golden path
5. Success metrics defined with measurement plan
6. All Ring 1 reqs tagged must-have or nice-to-have
7. Cross-epic dependencies resolved (one owning epic per REQ)
8. Internal references resolve (no orphan decision items, no phantom epics)
9. Open decisions closed or carried forward
10. Brenda signoff state recorded

### Feature at DOR (7 criteria, simplified for v1)
1. Feature name passes the "board sentence" test
2. 3–12 requirements grouped
3. All requirements tagged must/nice (or untagged flagged)
4. At least 3 testable acceptance criteria
5. Personas affected enumerated
6. Risk or stakeholder sensitivity flagged where applicable
7. Scope clearly bounded (not too-big)

### Story at DOR (existing ISB — no changes)
- 50% of acceptance criteria match testability patterns
- 5-dimension eval passes (clarity, testability, completeness, specificity, scope)
- Auto-repair available via "Fix DoR" if failing

---

## Architecture

**Built on:** Existing Intelligent Story Builder (ISB) Lovable app

**Stack:**
- Vite + React 18 + TypeScript + Tailwind + shadcn/ui
- Supabase (Postgres + Edge Functions)
- LLM via Lovable AI Gateway (production); direct OpenAI in local dev (working around an Edge Function deploy block)

**Routes:**
| Path | Purpose |
|---|---|
| `/` | Existing Story Generator (unchanged) |
| `/builder` | NEW Work Item Builder landing (type chooser + upload + paste) |
| `/epic-builder` | Epic mode |
| `/feature-builder` | Feature mode |
| `/dev-test` | Existing dev test page |

**Key architectural decision — "Path 2" split:**
The LLM produces judgment (feature groupings, names, rationales, extracted tags). The client computes deterministic math (must/nice counts, cleavage classes, cut menus, missing-REQ and duplicate-REQ detection). This eliminates the bookkeeping inconsistency bugs we hit when the LLM tried to do everything.

---

## What's built vs. not

### ✅ Built

**Stage 1 — Epic to DOR**
- Brief ingestion (paste + upload .docx/.md/.txt)
- Structured Epic extraction (name, goal, non-goals, personas, success metrics, shape detection)
- DOR checklist with 10 criteria
- Auto-detection of missing/duplicate/untagged REQs

**Stage 2 — Epic to Features**
- Cleavage-first decomposition with deterministic classification
- Self-consistent scope cut menu
- Anomalies + Blockers (LLM-judged + client auto-detected)
- Cross-epic dependency framing

**Stage 3 — Feature to Stories**
- "Decompose into User Stories" handoff button (routes with feature context in state)

**Feature mode** (single Feature)
- Single-Feature spec generation
- Optional parent Epic picker (hardcoded 10-Epic list)
- Too-big warning
- 7-criterion Feature DOR

**Work Item Builder landing**
- Mode chooser (Epic | Feature | Story) with visual cards
- Document upload (.docx via mammoth from esm.sh CDN, .md/.txt native)
- Combined paste + upload workflow

### ❌ Not built (followups log has full list)

**Persistence**
- No Supabase tables for Epic / Feature / Requirement yet
- Refresh wipes state
- No multi-epic dashboard
- No catalog ingest from xlsx

**Outputs**
- No docx export for Brenda signoff
- No Stage 3 pre-fill of Story Generator from feature context (button passes state, receiving page doesn't read it yet)

**Stage 1 enrichment**
- No persona detail enrichment
- No user journey scaffolding
- No success metric prompting
- No DOR gating (currently informational, not blocking)

**Integration**
- Edge Function `sb-epic-decompose` exists but unused (local dev calls OpenAI directly)
- Lovable GitHub connection broken; need to reconnect before deployed app sees changes
- npm install blocked by SSL cert issue; mammoth loads from esm.sh CDN as workaround

---

## Known issues (current build)

LLM judgment limits — tracked in `epic-builder-followups.md`:
- LLM occasionally drops REQs entirely (now auto-detected and flagged in red)
- Methodology Gates (REQ-0148, 0149, 0179, 0180) merge with Weekly Doc instead of splitting cleanly
- REQ-0152 / REQ-0153 placement anomaly (text references discharge but placed in Stakeholder Coordination) not caught despite explicit instruction
- LLM occasionally contradicts itself between requirement_tags and DOR criterion #6

Architectural quirks:
- HMR full-reload warning on Builder.tsx (cosmetic — ETHOS_EPICS constant + default export combo)
- esm.sh dependency for .docx parsing — needs internet on first use until npm is unblocked

---

## Key decisions locked

| Decision | Value |
|---|---|
| ISB integration approach | Extend in place — one app, one URL, shared data model |
| DOR rubrics | Tool proposes (none existed formally before) |
| PRD output format | Markdown in-app + exportable docx for non-tool users (Brenda) |
| Brenda signoff workflow | Outside the system on the docx; tool tracks date + status only |
| Catalog sync | Snapshot bootstrap from xlsx; tool is source of truth forward, no write-back |
| Multiple epics in flight | Supported (when persistence lands) |
| Backfill | Re-run Stage 1 on Epics 2, 3, 5 with existing briefs once persistence is live |
| LLM/client split | LLM does judgment; client does math (Path 2) |
| Feature mode scope | Single feature with too-big warning |
| Story mode | Both existing structured form AND new raw-text passthrough stay |
| Landing page | New `/builder` page (doesn't disrupt existing `/`) |

---

## Where to read more

| Topic | Doc |
|---|---|
| Full spec (capabilities, algorithm, v1 scope) | `C:\Users\aimee\handoff-notes\epic-decomposition-tool-spec.md` (also synced to `I:\My Drive\ecc\`) |
| Backlog of known issues + deferred work | `C:\Users\aimee\handoff-notes\epic-builder-followups.md` |
| ETHOS Epic Ring Decision Briefs | `I:\My Drive\ecc\epic-0[N]-...-ring-decision-brief.docx` (Epics 1-9) |
| ETHOS Requirements Catalog (canonical) | `I:\My Drive\ecc\ETHOS-Requirements-Catalog_ring1-sizing-done.xlsx` |
