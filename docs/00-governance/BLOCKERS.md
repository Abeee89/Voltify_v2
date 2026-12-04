# Blockers

Stage: 0 — Initialization
Update rule: a blocker is opened when a required input cannot be obtained from the repository or
its owner, and closed only by evidence (the document or decision arrives). A blocker is never
closed by substituting generic public material for school-specific material.

| ID | Blocker | Impact | Owner | Status |
| :--- | :--- | :--- | :--- | :--- |
| BLK-001 | The official `Capaian Pembelajaran` and `Alur Tujuan Pembelajaran` document for `Dasar-Dasar Teknik Ketenagalistrikan`, Fase E, has not been supplied to the repository. | Curriculum traceability cannot be finalized: every CP code, `Tujuan Pembelajaran` statement and assessment indicator in `docs/01-discovery/CURRICULUM-MAPPING.md` carries the `REQUIRING SCHOOL VALIDATION` marker. Blocks stage 2 (SDD curriculum section) and stage 7 (module specifications). | Kepala Sekolah / Guru pengampu | OPEN |
| BLK-002 | School-owned learning materials (`modul ajar`, teacher handouts, internal PUIL extracts) for the RAG corpus have not been supplied. | The RAG architecture cannot be specified or seeded: retrieval and grounding claims in `FR-AI-003` remain unimplementable against the school's own curriculum. Blocks stage 6 (AI planning) and the AI Tutor milestone. | Guru pengampu | OPEN |
| BLK-003 | The LLM provider account, API keys and token budget have not been decided. | Multi-provider strategy, model selection, rate-limit values and usage quotas (`FR-AI-002`, `FR-AI-013`, `FR-ADMIN-004`) cannot be finalized; fallback behaviour cannot be exercised end to end. Blocks stage 2 (provider ADR) and every AI milestone. | Research Student | OPEN |

## Curriculum Validation Coverage

Every `REQUIRING SCHOOL VALIDATION` marker in `docs/01-discovery/CURRICULUM-MAPPING.md` is
governed by `BLK-001`. Markers are removed only when the official Fase E document is supplied
and the mapped row is copied from it; until then the marker is the honest state of the claim,
not a defect to be cleaned up.

## Resolved Blockers

None.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05