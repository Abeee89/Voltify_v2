# API Endpoint Map

Stage: 4 — API and Security
Scope: the index of every operation, the requirement each group implements, the coverage of the
endpoint families named by prompt `4`, the request lifecycle that every surface runs, and the read
surfaces with their guards.
Related: `API-SPEC.md` (the contract this index points into), `AUTH-RBAC.md` (roles and
predicates), `API-VERSIONING.md` (the versioned HTTP surface and the operational probe),
`MODULE-MAP.md` §1 and §5 (module requirements).

## 1. Surface Summary

| Kind | Identifiers | Count |
| :--- | :--- | :--- |
| Authentication operations | `OP-AUTH-01` … `OP-AUTH-06` | 6 |
| Class management operations | `OP-CLASS-01` … `OP-CLASS-08` | 8 |
| Learning operations | `OP-LEARN-01` … `OP-LEARN-07` | 7 |
| Simulation operations | `OP-SIM-01` | 1 |
| Assessment and question bank operations | `OP-ASSESS-01` … `OP-ASSESS-10` | 10 |
| AI operations | `OP-AI-01` … `OP-AI-04` | 4 |
| Analytics operations | `OP-ANALYTICS-01`, `OP-ANALYTICS-02` | 2 |
| Notification operations | `OP-NOTIF-01`, `OP-NOTIF-02` | 2 |
| Engagement operations | `OP-EXTRA-01` … `OP-EXTRA-03` | 3 |
| Administrative operations | `OP-ADMIN-01` … `OP-ADMIN-07` | 7 |
| Server-rendered read surfaces | `RD-*` | 14 |
| Unindexed operational probe | `GET /api/v1/health` | 1 |

Fifty operations plus fourteen read surfaces make sixty-four indexed entries. The probe is
documented in `API-VERSIONING.md` §1 and appears in no group here, because it implements no
requirement and carries no operation identifier.

## 2. Operation Index

`Transport` is one of `action`, `route handler` or `page`. `Path or action` is copied from
`API-SPEC.md`; the `action:<group>.<name>` form is the stable logical name of a server action, not
a URL. `Limit` states the specific bucket when `API-SPEC.md` defines one, otherwise `default 60/min`,
which is the write-action bucket of `API-SPEC.md` §12.

| ID | Group | Transport | Path or action | Roles | Limit | Primary requirements |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| OP-AUTH-01 | Authentication | action | `action:auth.signInStudent` | anonymous | 5 failures per identifier in 10 min | FR-AUTH-002, FR-AUTH-007 |
| OP-AUTH-02 | Authentication | action | `action:auth.signInStaff` | anonymous | 5 failures per identifier in 10 min | FR-AUTH-001, FR-AUTH-007 |
| OP-AUTH-03 | Authentication | action | `action:auth.signOut` | authenticated | default 60/min | FR-AUTH-004 |
| OP-AUTH-04 | Authentication | action | `action:auth.requestReset` | anonymous | 3 per hour | FR-AUTH-006, FR-ADMIN-002 |
| OP-AUTH-05 | Authentication | action | `action:auth.confirmReset` | anonymous | default 60/min | FR-AUTH-006, FR-ADMIN-002 |
| OP-AUTH-06 | Authentication | action | `action:auth.changeCredential` | authenticated | default 60/min | FR-AUTH-006 |
| OP-CLASS-01 | Class management | action | `action:classes.createClass` | teacher, admin | 20 per hour | FR-CLASS-004, FR-CLASS-007 |
| OP-CLASS-02 | Class management | action | `action:classes.updateClass` | teacher (owner) | 60 per hour | FR-CLASS-004 |
| OP-CLASS-03 | Class management | action | `action:classes.archiveClass` | teacher (owner), admin | default 60/min | FR-CLASS-004 |
| OP-CLASS-04 | Class management | action | `action:classes.issueCode` | teacher (owner) | 10 per hour | FR-CLASS-001, FR-CLASS-002, FR-CLASS-006 |
| OP-CLASS-05 | Class management | action | `action:classes.revokeCode` | teacher (owner) | default 60/min | FR-CLASS-002, FR-CLASS-006 |
| OP-CLASS-06 | Class management | action | `action:classes.joinClass` | student | 10 per hour | FR-AUTH-003, FR-CLASS-002 |
| OP-CLASS-07 | Class management | action | `action:classes.addStudent` | teacher (owner) | default 60/min | FR-CLASS-003 |
| OP-CLASS-08 | Class management | action | `action:classes.removeStudent` | teacher (owner) | default 60/min | FR-CLASS-003 |
| OP-LEARN-01 | Learning | action | `action:learning.saveModuleMeta` | teacher | 60 per hour | FR-LEARN-002, FR-LEARN-006 |
| OP-LEARN-02 | Learning | action | `action:learning.saveSection` | teacher | 120 per hour | FR-LEARN-003, FR-LEARN-006 |
| OP-LEARN-03 | Learning | action | `action:learning.reorderSections` | teacher | default 60/min | FR-LEARN-005, FR-LEARN-006 |
| OP-LEARN-04 | Learning | action | `action:learning.saveObjective` | teacher | default 60/min | FR-LEARN-002 |
| OP-LEARN-05 | Learning | action | `action:learning.deleteSection` | teacher | default 60/min | FR-LEARN-006 |
| OP-LEARN-06 | Learning | action | `action:learning.publishModule` | teacher | 5 per hour | FR-LEARN-006 |
| OP-LEARN-07 | Learning | action | `action:learning.archiveModule` | teacher, admin | default 60/min | FR-LEARN-006 |
| OP-SIM-01 | Simulation | action | `action:simulation.recordAttempt` | student | 60 per minute | FR-SIM-001, FR-SIM-006 |
| RD-SIM-01 | Simulation | page | `/siswa/simulasi/<simId>` | student | — | — |
| OP-ASSESS-01 | Assessment | action | `action:assessment.saveMeta` | teacher (owner) | 60 per hour | FR-ASSESS-003, FR-ASSESS-004 |
| OP-ASSESS-02 | Assessment | action | `action:assessment.saveQuestion` | teacher (owner) | 120 per hour | FR-ASSESS-001 |
| OP-ASSESS-03 | Assessment | action | `action:assessment.saveOptions` | teacher (owner) | default 60/min | FR-ASSESS-002 |
| OP-ASSESS-04 | Assessment | action | `action:assessment.deleteQuestion` | teacher (owner) | default 60/min | FR-ASSESS-001 |
| OP-ASSESS-05 | Assessment | action | `action:assessment.publishAssessment` | teacher (owner) | 5 per hour | FR-ASSESS-004 |
| OP-ASSESS-06 | Assessment | action | `action:assessment.closeAssessment` | teacher (owner) | default 60/min | FR-ASSESS-004 |
| OP-ASSESS-07 | Assessment | action | `action:assessment.grantRetake` | teacher (owner) | default 60/min | FR-ASSESS-009 |
| OP-ASSESS-08 | Assessment | action | `action:assessment.startAttempt` | student | default 60/min | FR-ASSESS-005 |
| OP-ASSESS-09 | Assessment | action | `action:assessment.submitAttempt` | student (own attempt) | 5 per minute | FR-ASSESS-006, FR-ASSESS-009 |
| OP-ASSESS-10 | Assessment | action | `action:assessment.voidAttempt` | teacher (owner) | default 60/min | FR-ASSESS-006 |
| OP-AI-01 | AI | action | `action:ai.requestEvaluation` | teacher (owner), student (own attempt) | 3 regenerations per attempt | FR-AI-004, FR-AI-005, FR-AI-006 |
| OP-AI-02 | AI | action | `action:ai.approveRemedialSet` | teacher (owner) | default 60/min | FR-AI-010 |
| OP-AI-03 | AI | action | `action:ai.rejectRemedialSet` | teacher (owner) | default 60/min | FR-AI-010 |
| OP-AI-04 | AI | route handler | `/api/v1/tutor/stream` | student | 20 per hour and the class quota | FR-AI-007, FR-AI-008, FR-AI-009 |
| OP-ANALYTICS-01 | Analytics | action | `action:analytics.recordEvent` | student | 60 per minute | FR-ANALYTICS-003 |
| OP-ANALYTICS-02 | Analytics | route handler | `/api/v1/exports/attempts?class_id=&from=&to=&format=csv` | teacher (owner) | 5 per hour | FR-ANALYTICS-004 |
| OP-NOTIF-01 | Notification | action | `action:notifications.markRead` | authenticated | default 60/min | FR-NOTIF-001, FR-NOTIF-002 |
| OP-NOTIF-02 | Notification | action | `action:notifications.markAllRead` | authenticated | 10 per hour | FR-NOTIF-001, FR-NOTIF-002 |
| OP-EXTRA-01 | Engagement | action | `action:engagement.saveNote` | student | default 60/min | FR-EXTRA-001 |
| OP-EXTRA-02 | Engagement | action | `action:engagement.createFlashcard` | student | 60 per hour | FR-EXTRA-002 |
| OP-EXTRA-03 | Engagement | action | `action:engagement.reviewFlashcard` | student | default 60/min | FR-EXTRA-002 |
| OP-ADMIN-01 | Admin | action | `action:admin.createStaff` | admin | default 60/min | FR-ADMIN-001 |
| OP-ADMIN-02 | Admin | action | `action:admin.setUserStatus` | admin | default 60/min | FR-ADMIN-001, FR-ADMIN-002 |
| OP-ADMIN-03 | Admin | action | `action:admin.resetCredential` | admin, teacher (own class) | default 60/min | FR-ADMIN-002 |
| OP-ADMIN-04 | Admin | action | `action:admin.upsertAcademicYear` | admin | default 60/min | FR-ADMIN-003 |
| OP-ADMIN-05 | Admin | action | `action:admin.upsertSubject` | admin | default 60/min | FR-ADMIN-003 |
| OP-ADMIN-06 | Admin | action | `action:admin.upsertCpMapping` | admin | default 60/min | FR-ADMIN-003 |
| OP-ADMIN-07 | Admin | action | `action:admin.setQuotaLimits` | admin | default 60/min | FR-ADMIN-004 |
| RD-AUTH-01 | Read surface | page | `/masuk`, `/siswa/masuk` | anonymous | — | — |
| RD-CLASS-01 | Read surface | page | `/guru/kelas`, `/guru/kelas/<id>` | teacher (owner) | — | — |
| RD-CLASS-02 | Read surface | page | `/siswa` | student | — | — |
| RD-LEARN-01 | Read surface | page | `/siswa/modul/<id>` | student | — | — |
| RD-LEARN-02 | Read surface | page | `/guru/modul`, `/guru/modul/<id>` | teacher | — | — |
| RD-ASSESS-01 | Read surface | page | `/siswa/asesmen/<id>` | student | — | — |
| RD-ASSESS-02 | Read surface | page | `/siswa/asesmen/<id>/hasil` | student (own attempt) | — | — |
| RD-ASSESS-03 | Read surface | page | `/guru/asesmen/<id>` | teacher (owner) | — | — |
| RD-ASSESS-04 | Read surface | page | `/siswa/umpan-balik/<attemptId>` | student (own attempt) | — | — |
| RD-AI-01 | Read surface | page | `/guru/peta` | teacher (owner) | — | — |
| RD-AI-03 | Read surface | page | Student layouts (tutor panel) | student (own conversation) | — | — |
| RD-ADMIN-01 | Read surface | page | `/admin/pengguna`, `/admin/data-master`, `/admin/kurikulum`, `/admin/ai` | admin | — | — |
| RD-NOTIF-01 | Read surface | page | Student and teacher layouts | authenticated | — | — |

## 3. Group to Requirement Map

Each row mirrors `MODULE-MAP.md` §5: the group is served by that module, and the ranges are the
requirements the module already owns. A read surface implements no requirement on its own, so its
rows carry `—` in §2 and the read group carries no range here.

| Group | Module | Requirements |
| :--- | :--- | :--- |
| Authentication | `identity` | `FR-AUTH-001`–`FR-AUTH-007`, `FR-ADMIN-001`, `FR-ADMIN-002` |
| Class management | `classes` | `FR-CLASS-001`–`FR-CLASS-007`, `FR-AUTH-003` |
| Learning | `learning` | `FR-LEARN-001`–`FR-LEARN-007` |
| Simulation | `simulation` | `FR-SIM-001`–`FR-SIM-010`, `FR-EXTRA-004` |
| Assessment | `assessment` | `FR-ASSESS-001`–`FR-ASSESS-010` |
| AI | `ai-core`, `ai-feedback`, `ai-tutor` | `FR-AI-001`–`FR-AI-014` |
| Analytics | `analytics` | `FR-ANALYTICS-001`–`FR-ANALYTICS-005` |
| Notification | `notifications` | `FR-NOTIF-001`–`FR-NOTIF-003` |
| Engagement | `engagement` | `FR-EXTRA-001`–`FR-EXTRA-003` |
| Admin | `admin`, `identity` | `FR-ADMIN-001`–`FR-ADMIN-004` |

## 4. Prompt Family Coverage

Every family named by prompt `4` is served by at least one operation here, so a reviewer can check
the coverage line by line.

| Endpoint family (prompt `4`) | Operations that serve it |
| :--- | :--- |
| Authentication | `OP-AUTH-01` … `OP-AUTH-06` |
| Class management | `OP-CLASS-01` … `OP-CLASS-05` |
| Student enrollment | `OP-CLASS-06` … `OP-CLASS-08` |
| Material management | `OP-LEARN-01` … `OP-LEARN-07` |
| Assessment | `OP-ASSESS-01`, `OP-ASSESS-05`, `OP-ASSESS-06`, `OP-ASSESS-10` |
| Question bank | `OP-ASSESS-02` … `OP-ASSESS-04` |
| Assessment submission | `OP-ASSESS-08`, `OP-ASSESS-09` |
| Assessment results | `OP-ASSESS-07`, `RD-ASSESS-02`, `RD-ASSESS-03`, `OP-ANALYTICS-02` |
| AI feedback | `OP-AI-01` … `OP-AI-03` |
| AI Tutor | `OP-AI-04` |
| Simulation with server persistence | `OP-SIM-01` |
| Learning analytics | `OP-ANALYTICS-01`, `OP-ANALYTICS-02`, `RD-AI-01` |
| Admin | `OP-ADMIN-01` … `OP-ADMIN-07` |

## 5. Request Lifecycle

```mermaid
flowchart TD
    A[Request: action, route handler or page load] --> B[Origin and content-type check]
    B -->|fail: FORBIDDEN or BAD_REQUEST| Z[Failure envelope]
    B --> C[Session lookup by token hash]
    C -->|fail: AUTH_REQUIRED| Z
    C --> D[Role guard requireRole]
    D -->|fail: FORBIDDEN| Z
    D --> E[Zod schema parse]
    E -->|fail: VALIDATION_FAILED with fields| Z
    E --> F[Module function with explicit actor]
    F -->|predicate miss: NOT_FOUND or FORBIDDEN| Z
    F --> G[Transaction]
    G -->|conflict, closed window, rate limit: 409, 409, 429| Z
    G -->|commit| H[Success envelope]
```

Four checks short-circuit before the module function runs (origin and content type, session, role,
schema), and the ownership predicate is the fifth, inside the function. In every case the mapper of
`API-ERROR-HANDLING.md` §9 turns the failure into the same envelope, so a caller cannot tell which
layer refused it beyond the code it is given.

## 6. Read Surface Index

Reads are page loads. They are indexed because their guards are part of the security contract.

| ID | Page path | Roles | Guard |
| :--- | :--- | :--- | :--- |
| RD-SIM-01 | `/siswa/simulasi/<simId>` | student | Simulation enabled and linked to an enrolled module |
| RD-AUTH-01 | `/masuk`, `/siswa/masuk` | anonymous | Redirects an authenticated session to its home |
| RD-CLASS-01 | `/guru/kelas`, `/guru/kelas/<id>` | teacher | Ownership of the class |
| RD-CLASS-02 | `/siswa` | student | Enrollment list of the caller only |
| RD-LEARN-01 | `/siswa/modul/<id>` | student | Enrolled class of the module, published status |
| RD-LEARN-02 | `/guru/modul`, `/guru/modul/<id>` | teacher | Module author or subject teacher; drafts visible only to authors |
| RD-ASSESS-01 | `/siswa/asesmen/<id>` | student | Enrollment and assessment window |
| RD-ASSESS-02 | `/siswa/asesmen/<id>/hasil` | student | Own attempt only |
| RD-ASSESS-03 | `/guru/asesmen/<id>` | teacher | Class ownership; keys only after the assessment closes |
| RD-ASSESS-04 | `/siswa/umpan-balik/<attemptId>` | student | Own attempt only |
| RD-AI-01 | `/guru/peta` | teacher | Class ownership |
| RD-AI-03 | Student layouts (tutor panel) | student | Own conversation only |
| RD-ADMIN-01 | `/admin/pengguna`, `/admin/data-master`, `/admin/kurikulum`, `/admin/ai` | admin | Role |
| RD-NOTIF-01 | Student and teacher layouts | authenticated | Own notifications only |

## 7. Consistency Rules

1. Every `OP-` identifier and every `RD-` identifier in this file exists in `API-SPEC.md` and in
   `AUTH-RBAC.md` §4. An identifier that appears in one file and not in another is a defect in the
   file that lacks it, not a new operation.
2. An operation appears in exactly one group. Read surfaces form one group and never appear beside
   a mutating operation.
3. The identifier count of this file equals the count in `API-SPEC.md`: fifty operations plus
   fourteen read surfaces.
4. An identifier is never renumbered. A retired operation keeps its identifier and is marked
   retired in `API-SPEC.md`, so an old reference stays resolvable.
5. A change to a path, a role or a request field is made in `API-SPEC.md` first and copied here in
   the same commit; `API-VERSIONING.md` §3 states when that change needs a new version.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
