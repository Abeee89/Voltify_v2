# Data Flow

Stage: 2 — Architecture
Purpose: the runtime flows that carry the approved requirements, including where data is
validated, where it is persisted, and where it must not go.

## 1. Flow Inventory

| # | Flow | Requirements | Writes |
| :--- | :--- | :--- | :--- |
| DF-01 | Student joins a class with a code | `FR-AUTH-003`, `FR-CLASS-001`, `FR-CLASS-002` | `class_enrollments`, `learning_events` |
| DF-02 | Student reads a module | `FR-LEARN-001`–`FR-LEARN-005` | `student_progress`, `learning_events` |
| DF-03 | Student interacts with a simulation | `FR-SIM-001`–`FR-SIM-007`, `FR-ANALYTICS-003` | `learning_events` |
| DF-04 | Student submits an assessment | `FR-ASSESS-005`, `FR-ASSESS-006`, `FR-ASSESS-007` | `assessment_attempts`, `student_answers`, `assessment_results` |
| DF-05 | Diagnostic feedback generation | `FR-AI-004`–`FR-AI-006`, `FR-AI-010`, `FR-AI-011`, `FR-AI-014`, `FR-NOTIF-001` | `ai_calls`, `ai_evaluations`, `remedial_sets`, `notifications` |
| DF-06 | Tutor question with context and guardrail | `FR-AI-003`, `FR-AI-007`–`FR-AI-009` | `ai_calls`, `chat_messages` |
| DF-07 | Teacher heatmap and CSV export | `FR-ANALYTICS-002`, `FR-ANALYTICS-004` | none (read-only, audit log entry) |

## 2. DF-01 Join a Class

```mermaid
sequenceDiagram
    participant S as Student browser
    participant A as Server action
    participant C as classes module
    participant I as identity module
    participant D as Neon
    S->>A: submit code + credential
    A->>I: signInWithCredentials()
    I->>D: verify credential, insert session
    A->>C: joinByCode(studentId, code)
    C->>D: select code where active and not expired
    alt code valid
        C->>D: insert enrollment (unique student+class)
        C-->>A: class and teacher name
        A-->>S: redirect to student dashboard
    else expired or inactive
        C-->>A: AppError CONFLICT with reason
        A-->>S: "Kode kelas sudah tidak berlaku"
    end
```

Ordering matters: the session is established before enrollment, so a retry after a network
failure cannot create an enrollment without an authenticated identity. The unique constraint on
student and class makes the operation idempotent under `FR-AUTH-003`.

## 3. DF-02 Read a Module

```mermaid
sequenceDiagram
    participant S as Student browser
    participant R as RSC route
    participant L as learning module
    participant C as classes module
    participant Cache as Content cache
    participant D as Neon
    S->>R: GET /siswa/modul/moduleId
    R->>L: getModuleForStudent(actor, moduleId)
    L->>C: isEnrolled(studentId, classId of module)
    C->>D: select enrollment
    L->>Cache: published module content
    alt cache hit
        Cache-->>L: rendered sections
    else cache miss
        L->>D: select module, sections, objectives
        L->>Cache: store until next publication
    end
    L-->>R: module view model
    R-->>S: HTML with embedded simulation slot
    R->>D: insert progress marker (fire-and-forget via analytics)
```

Published content is cached, so a lesson does not re-render the same Markdown for every student.
The enrollment check is not cached, because it is authorization (`NFR-SEC-002`).

## 4. DF-03 Simulation Interaction

```mermaid
sequenceDiagram
    participant S as Student
    participant H as Harness
    participant E as Engine
    participant V as Motion + SVG
    participant An as analytics module
    S->>H: change parameter (slider, band, toggle)
    H->>H: clamp to declared boundaries
    H->>E: compute(typed input)
    E-->>H: typed result with formula traces
    H->>V: render state
    V-->>S: animation within one frame
    H->>An: recordEvent(simulation_interaction)
    S->>H: "Tanya AI tentang Simulasi Ini"
    H->>H: toSnapshot(current input, current output)
```

No network call occurs between the parameter change and the frame: the engine runs in the
browser, which is what makes `NFR-PERF-002` reachable. Event recording is debounced and never
blocks rendering.

## 5. DF-04 Submit an Assessment

```mermaid
sequenceDiagram
    participant S as Student
    participant A as Server action
    participant As as assessment module
    participant D as Neon
    S->>A: submit answers + attempt id
    A->>As: submitAttempt(actor, attemptId, answers)
    As->>D: select attempt for update
    alt attempt already submitted
        As-->>A: stored result
        A-->>S: review page (no second write)
    else attempt open or expired
        As->>D: insert student_answers
        As->>As: scoreAttempt(stored answers)
        As->>D: update assessment_results, attempt status
        As-->>A: result
        A-->>S: score page
    end
```

The attempt row is locked for the duration of the transaction, so two browser tabs cannot both
write a score (`FR-ASSESS-009`). The score is derived from stored answer rows, not from the
request payload, which is the guarantee behind `NFR-DATA-001`.

## 6. DF-05 Diagnostic Feedback

```mermaid
sequenceDiagram
    participant As as assessment module
    participant F as ai-feedback module
    participant Q as ai-core quota
    participant R as Retriever (pgvector)
    participant P as Provider adapter
    participant V as Validator
    participant D as Neon
    participant N as notifications
    As->>F: evaluateAttempt(attemptId)
    F->>Q: checkQuota(studentId, classId)
    alt quota exhausted
        Q-->>F: RATE_LIMITED
        F->>D: store evaluation (fallback, reason quota)
    else quota available
        F->>R: top-k chunks for weak topics
        R-->>F: chunk ids + text
        F->>P: generateObject(schema, context)
        P-->>F: candidate narrative
        F->>V: schema + numeric cross-check + sanitize
        alt valid
            V-->>F: accepted
            F->>D: insert ai_evaluations (with chunk ids, prompt version)
        else invalid or provider error
            F->>D: insert ai_evaluations (fallback, generated_without_ai)
        end
    end
    F->>N: notifyFeedbackReady(studentId, attemptId)
    N->>D: insert notification
```

Feedback generation runs after the score is committed, so a provider failure can never take the
score away. The fallback row is stored, not discarded, because `SM-02` counts it as a failure and
the researcher needs the count.

## 7. DF-06 Tutor Question

```mermaid
sequenceDiagram
    participant S as Student
    participant H as Route handler (stream)
    participant T as ai-tutor module
    participant As as assessment module
    participant Q as ai-core quota
    participant R as Retriever
    participant P as Provider adapter
    S->>H: POST question + page context + simulation snapshot
    H->>T: askTutor(actor, context)
    T->>As: getAttemptState(studentId)
    alt attempt open
        T->>T: restricted prompt (hint only, no answer)
    else no open attempt
        T->>T: standard Socratic prompt
    end
    T->>Q: checkQuota(studentId, classId)
    Q-->>T: allow
    T->>R: retrieve approved chunks
    R-->>T: chunks
    T->>P: streamText(with context and guardrail)
    P-->>H: token stream
    H-->>S: streamed text
    T->>T: persist message pair and call record
```

The guardrail query happens before prompt assembly, so the model never receives the item text of
an open assessment in the standard prompt. Every streamed turn is persisted after completion so a
student can resume the conversation and `SM-03` can sample it.

## 8. DF-07 Teacher Analytics and Export

```mermaid
sequenceDiagram
    participant T as Teacher
    participant R as RSC route
    participant An as analytics module
    participant As as assessment module
    participant D as Neon
    T->>R: GET /guru/peta?classId
    R->>An: getClassHeatmap(actor, classId)
    An->>As: results for class attempts (ownership checked)
    As->>D: select scores and answers
    An-->>R: topic shares and item drill-down
    T->>R: GET /api/v1/exports/attempts?classId&from&to
    R->>An: exportAttemptsCsv(actor, filter)
    An->>D: select attempts joined to students of the class
    An-->>R: CSV stream
    R-->>T: file download with header row
```

Export is a route handler rather than a server action because the response is a file, and the
rate limit is applied per teacher to keep a large class export from being a denial-of-service
vector.

## 9. Data Classification

| Class | Examples | Client exposure | Retention |
| :--- | :--- | :--- | :--- |
| Credential material | password hash, PIN hash, session token | never | session until revocation; history purged on account deletion |
| Answer keys and diagnoses | `is_correct`, `distractor_diagnosis` | only after the assessment closes and only to the owning teacher or the student's own review | with the assessment |
| Student answers and scores | answer rows, results | student own, teacher for own classes | academic year plus the research period |
| AI records | evaluation text, chunk identifiers, call metadata | student own, teacher for own classes, admin usage view | academic year |
| Chat content | messages | student own | academic year, then deleted on request |
| Operational metadata | request ids, latencies, provider names | admin aggregate only | 90 days for logs; call rows kept with the academic year |

Personal data is limited to what the school already holds: name, username/NISN, and the class
relationship. No email is required for students, and no sensitive personal data is sent to a
provider beyond the student's own question text and the identifiers needed to scope the answer.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05