# Target Users

Stage: 1 — Discovery
Primary source: `Resume_Pengembangan_E-Learning_Dasar_Listrik_AI.md` §2 (device context) and
§3 (roles and authentication).

## 1. Shared Context

| Dimension | Reality the design must respect |
| :--- | :--- |
| Institution | SMK Nasional Berbah, one vocational secondary school, one academic year at a time |
| Subject | `Dasar-Dasar Teknik Ketenagalistrikan`, `Fase E` / `Kelas X`, six topic areas listed in `CURRICULUM-MAPPING.md` |
| Devices | School laboratory PCs and students' own Android phones; mobile-first layout, usable on a 360 px-wide viewport |
| Network | Shared school connection around 10 Mbps; pages must stay usable on a slow link, which sets `NFR-PERF-001` |
| Language | Interface and learning content in Indonesian; formulas and symbols in standard notation |
| Literacy | Grade X vocational students, roughly 15–16 years old; short sentences, one idea per screen section, worked examples before abstraction |
| Identity | Students may have no personal email; teachers and admins do (see §2) |

## 2. Student

**Goals.** Pass the subject, understand why a circuit behaves as it does, and prepare for
laboratory practice without risking equipment.

**Representative tasks.**
1. Join a class with the code the teacher writes on the board, using a username/NISN and a PIN.
2. Read a module, then manipulate the simulation embedded in it.
3. Take a pretest, a topic quiz and a posttest, and read the feedback afterwards.
4. Ask the tutor a question at home about the page currently open.
5. Review mistakes, notes, flashcards and earned badges before an assessment.

**Pain points.** Score-only feedback (PR-01); static diagrams (PR-02); no one to ask at home
(PR-03); no email address to register with; a phone that is slower than the laboratory PC.

**Access rights.** Own enrollment, own attempts, own answers, own AI evaluations, own notes,
flashcards and badges. No access to other students' results, to answer keys before an assessment
closes, or to teacher and admin surfaces. Enforced server-side (`FR-AUTH-005`).

## 3. Teacher

**Goals.** Deliver the approved curriculum, diagnose class-wide misconceptions quickly, and
keep control of what is assessed and what the AI may say about a student.

**Representative tasks.**
1. Create a class, generate a join code, set its expiry, rotate it when it leaks.
2. Publish modules and author multiple-choice items with a topic tag, a cognitive level and a
   per-distractor diagnosis.
3. Publish an assessment to a class and monitor attempts.
4. Read the misconception heatmap, then reteach the weakest topic in class.
5. Export pretest and posttest data for the research analysis.

**Pain points.** Marking load with no diagnostic return; no visibility of which misconception is
common; uncertainty about what an AI told a student; class codes that outlive the class.

**Access rights.** Own classes, own roster, own question bank, own modules, results of students
enrolled in own classes, and AI evaluations belonging to those attempts. No access to another
teacher's classes or to system administration. Enforced server-side (`FR-AUTH-005`).

## 4. Admin

**Goals.** Keep accounts, classes, curriculum mapping and AI spend under control without
touching pedagogical content.

**Representative tasks.**
1. Create and deactivate teacher accounts; create student accounts and reset a PIN.
2. Maintain academic-year and class master data, and the CP mapping used by modules.
3. Watch AI usage and token consumption against the budget.
4. Perform system maintenance and account recovery.

**Pain points.** Students without email; forgotten PINS; unbounded AI cost; unclear ownership of
master data.

**Access rights.** All accounts and master data, AI usage metadata, system configuration.
Read access to pedagogical content for support purposes, with the explicit rule that an admin
does not silently edit a teacher's assessment. Enforced server-side (`FR-AUTH-005`).

## 5. Role Capability Matrix

| Capability | Student | Teacher | Admin |
| :--- | :--- | :--- | :--- |
| Join a class with a code | yes | no (owns the code) | no |
| Generate or rotate a class code | no | own classes | no |
| Author questions and modules | no | yes | read-only support |
| Take an assessment | yes | no | no |
| View class-wide results | own only | own classes | no |
| View AI usage and quotas | own usage | own classes | all |
| Manage accounts | no | no | yes |

## 6. Non-Users (v1)

Parents, alumni, other schools' staff and external researchers have no account and no surface.
Any future access is a scope change requiring an approved revision of `SCOPE.md`.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05