# M04 — Dependency Map

Milestone: M04 — AI Core
Purpose: what M04 consumes from prior milestones and from its own chapters, and what later
milestones consume from M04. Dependencies follow `MILESTONE-ROADMAP.md` §7 (depends on M02,
ADR-0005, ADR-0006) and the ai-core ownership split of `docs/02-architecture/MODULE-MAP.md` §1.
Related: `IMPLEMENTATION-PLAN.md`, `CHAPTER-MAP.md`, `TASK-BREAKDOWN.md`,
`docs/02-architecture/MODULE-MAP.md` §1, §3, `docs/03-data/DATABASE-DESIGN.md` §7, §10–§11,
`docs/02-architecture/adr/ADR-0005`, `ADR-0006`.

## 1. Inbound (M04 consumes)

|Dependency|Source|Consumed by|Notes|
|:---|:---|:---|:---|
|Drizzle client + migration runner + `platform/db`|M00/M01 (C00-01/C01-01)|C04-02/03/05 (schema + migrations)|if not built by execution time, the chapter uses the same client contract; the four ai-core tables are schema-owned by M04 (`MODULE-MAP.md` §1) and their migration lands in M04|
|`platform/config` env validation + `platform/errors`|M00/M01 (C00-01/C01-01)|C04-01 (provider/model resolution, server-only credentials), C04-05 (quota limits as config)|credentials never leave `platform/config` (`NFR-SEC-001`); no `NEXT_PUBLIC_` AI variable exists|
|Identity actor + `requireRole`|M01 (C01-02, `modules/identity`)|C04-01/05 (`user_id` on `ai_calls`, actor context on the public functions)|uniform `FORBIDDEN`/`NOT_FOUND` per `AUTH-RBAC.md` §5|
|Learning source content (`learning_modules`, `module_sections`)|M02 (C02-01, `modules/learning`)|C04-03 (`material_chunks` FK targets; retrieval context)|**not yet implemented at plan time**: M04 declares the FK rows and owns the chunk table's schema; integration fixtures insert chunk rows directly; the writer path stays M02's (plan header note, `IMPLEMENTATION-PLAN.md` §2, §5 step 3)|
|Enrollment scope for retrieval|M01/M02 (`classes.isEnrolled`, learning reads)|C04-03 (retrieval restricted to enrolled modules per `ADR-0006`)|the scope filter is a contract of `retrieveChunks`; M07 passes the enrollment-derived module list, M04 asserts module-bound retrieval|
|Seed runner + reference tier|M01 (C01-05)|C04-02 (three `ai_prompts` seed rows)|reference tier per `SEED-DATA-STRATEGY.md` §3; idempotent on `(key, version)`|

## 2. Intra-M04 (chapter → chapter)

|Dependency|Required by|Provides|
|:---|:---|:---|
|C04-01 → C04-02|C04-02|registry resolution (provider/model), contract surface used by pipeline tests|
|C04-01 → C04-03|C04-03|`embed` via the registry (query embedding, `RAG-ARCHITECTURE.md` §5)|
|C04-01 → C04-05|C04-05|provider call surfaces + `ProviderError` for fallback|
|C04-02 → C04-05|C04-05|`prompt_key`/`prompt_version` in `recordCall`; resolved template for the pipeline|
|C04-04 → C04-05|C04-05|reject decision feeding the fallback path (FR-AI-014)|
|C04-05 is last|—|consumes C04-01, C04-02, C04-04|

C04-04 (validator) has no inbound chapter dependency (pure functions) and may run in
parallel. C04-03 and C04-02 both add schema/migrations; they are independent of each other
except that both share `platform/db` and their migrations must merge into one applyable set
(`CHAPTER-MAP.md` §3).

## 3. Outbound (later milestones consume)

|Dependency|Consumer|Notes|
|:---|:---|:---|
|Adapter contract + registry + stub|M06 (feedback generation), M07 (tutor streaming)|features call `ai-core`; provider swap remains config-only|
|Prompt registry + three templates|M06 (diagnostic-feedback), M07 (tutor-socratic/tutor-guarded)|versioned templates, resolvable by key|
|`retrieveChunks` + `material_chunks` rows|M07 (context assembly, `chat_messages.chunk_ids`), M06 (evaluation grounding, `ai_evaluations.chunk_ids`), M08/M14 (corpus/SM-03)|retrieval already enrollment-scoped; M02 republication replaces chunks|
|Validator checks|M06/M07 pipelines (fallback decisions); M12 security suite (adversarial fixtures)|sanitised output is the only text that reaches UI/persistence|
|Quota guard + `ai_quotas`|M06 (OP-AI-01 regeneration cap seam), M07 (OP-AI-04 two-scope refusal), `admin.getAiUsage` (MODULE-MAP.md)|persisted windows survive redeploys|
|`recordCall` + `ai_calls`|`ai-feedback`/`ai-tutor` (write side), analytics/M08 (SM-02/SM-10/SM-15 readouts), admin usage view (M06/M07)|no content ever logged; six fields complete|
|Fallback builder (FR-AI-014)|M06 (stored fallback evaluation), M07 (closed stream fallback frame)|the acceptance floor while `BLK-003` is open|

## 4. Verification Gate

C04-01 cannot exit before U-401..U-404 pass; C04-02 before U-405 and the applied migration;
C04-03 before I-403..I-405 and I-407; C04-04 before U-406..U-408; C04-05 before U-409,
U-410, I-406, I-408 (`TEST-PLAN.md` §1). E-401 runs once all chapters are green.

---

Status: APPROVED (pending human decision on this proposal)
Owner: Research Student
Last Updated: 2026-12-07