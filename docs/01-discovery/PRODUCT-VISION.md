# Product Vision

Stage: 1 — Discovery

## 1. Vision Statement

An AI-assisted learning platform for `Dasar-Dasar Teknik Ketenagalistrikan` at SMK Nasional
Berbah in which a Grade X student can see electricity behave, be told precisely which idea they
misunderstood, and be guided back to the right idea at home — while the teacher keeps authority
over curriculum, questions, classes and the final judgement of a student's work.

## 2. Three Differentiators

| # | Differentiator | What makes it different | Requirement anchors |
| :--- | :--- | :--- | :--- |
| 1 | Deterministic simulation engine | Every electrical quantity is computed by unit-tested TypeScript from the same formulas the textbook uses; the model never produces a number. Parameter changes drive motion, heat and trip animations in the same frame budget, so the causal link is observable rather than narrated. | `FR-SIM-001`–`FR-SIM-005` |
| 2 | Distractor-metadata diagnostic feedback | Each wrong option carries the misconception it represents, so a wrong answer becomes a diagnosis instead of a lost mark. The deterministic score is computed first; the AI narrates the diagnosis afterwards, never the reverse. | `FR-ASSESS-002`, `FR-AI-004`, `FR-AI-005` |
| 3 | Context-aware Socratic tutor grounded in teacher material | The tutor receives the active module, the live simulation snapshot and the student's weak topics, retrieves from approved school material, and refuses to hand over answers during an active assessment. | `FR-AI-003`, `FR-AI-008`, `FR-AI-009` |

## 3. Non-Negotiable Engineering Split

All physics and all scoring are deterministic TypeScript: Ohm's law, Kirchhoff's laws, IEC 60062
colour codes, PUIL ampacity and voltage drop, and every assessment score. The LLM only
interprets state, explains concepts and composes pedagogical prose. A model output that
contains a computed number other than one supplied to it in the prompt is a defect, not a
feature. This split is the governing constraint from `AGENTS.md` §3 and `Resume` §2.

## 4. What the Product Is Not

- Not a replacement for laboratory practice; it prepares and reinforces it.
- Not an autonomous grader: scores come from a scoring function, and the teacher retains the
  authority to review results.
- Not a general chatbot: the tutor is scoped to this subject, this class and this page.
- Not a multi-school SaaS in v1; it serves one school and one academic year (see `SCOPE.md`).

## 5. Success in One Sentence

A student who fails a parallel-circuit question is shown the branch current animation, told that
they added parallel resistances as if they were in series, handed two more questions on that
single misconception, and can ask why at 21:00 and receive an answer drawn from their teacher's
own material.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05