# Indexing Strategy

Stage: 3 — Data Design
Scope: every index beyond primary keys and unique constraints, the query it serves, and the
maintenance cost it carries. Unique indexes are listed in `DATABASE-CONSTRAINTS.md` §4 and not
repeated here.

## 1. Rules

1. An index exists because a named query in `DATA-FLOW.md` or a screen needs it. An index without
   a query is removed at review.
2. Column order follows the predicate: equality columns first, then range, then sort.
3. Partial indexes are preferred for state filters (`WHERE removed_at IS NULL`,
   `WHERE status = 'in_progress'`), because the live subset is a small fraction of the rows.
4. Covering indexes are added only where a hot read would otherwise hit the table (attempt lists,
   notification badge counts).
5. Every index is declared in the Drizzle schema so the generated migration contains it; an index
   created by hand is a defect.

## 2. Identity and Sessions

| Index | Table | Definition | Query served |
| :--- | :--- | :--- | :--- |
| `users_role_status_idx` | `users` | `(role, status)` | Admin account list filtered by role |
| `sessions_user_idx` | `sessions` | `(user_id)` where `revoked_at IS NULL` | Session list and revoke-all on reset |
| `sessions_expiry_idx` | `sessions` | `(expires_at)` | Purge of expired sessions |
| `login_attempts_throttle_idx` | `login_attempts` | `(identifier_hash, attempted_at DESC)` | Count failures in the last ten minutes |
| `login_attempts_purge_idx` | `login_attempts` | `(attempted_at)` | Retention purge |
| `verifications_lookup_idx` | `verifications` | `(identifier, expires_at DESC)` where `used_at IS NULL` | Reset token validation |

## 3. Master Data and Classes

| Index | Table | Definition | Query served |
| :--- | :--- | :--- | :--- |
| `cp_mappings_subject_idx` | `cp_mappings` | `(subject_id, validation_status)` | Modules awaiting validated CP rows |
| `classes_teacher_idx` | `classes` | `(teacher_id, archived_at)` | Teacher dashboard |
| `classes_year_idx` | `classes` | `(academic_year_id, subject_id)` | Admin class list |
| `class_codes_class_idx` | `class_codes` | `(class_id)` where `revoked_at IS NULL` | Current code for a class |
| `class_codes_expiry_idx` | `class_codes` | `(expires_at)` where `revoked_at IS NULL` | Expiry reminder materialisation |
| `class_enrollments_student_idx` | `class_enrollments` | `(student_id)` where `removed_at IS NULL` | Student dashboard: enrolled classes |
| `class_enrollments_class_idx` | `class_enrollments` | `(class_id)` where `removed_at IS NULL` | Roster, and the recipient list for publication notifications |

## 4. Learning

| Index | Table | Definition | Query served |
| :--- | :--- | :--- | :--- |
| `learning_modules_status_idx` | `learning_modules` | `(status, published_at DESC)` | Module list for students and teachers |
| `learning_modules_subject_order_idx` | `learning_modules` | `(subject_id, order_index)` | Sequence navigation, next and previous module |
| `module_objectives_module_idx` | `module_objectives` | `(module_id, order_index)` | Objective list |
| `module_sections_module_idx` | `module_sections` | `(module_id, order_index)` | Section render |
| `module_simulation_links_module_idx` | `module_simulation_links` | `(module_id, order_index)` | Simulation placement |
| `simulations_topic_idx` | `simulations` | `(topic_tag)` where `is_enabled` | Simulation catalog per topic |

## 5. Assessment

| Index | Table | Definition | Query served |
| :--- | :--- | :--- | :--- |
| `assessments_class_type_idx` | `assessments` | `(class_id, type, status)` | Teacher assessment list per class |
| `assessments_window_idx` | `assessments` | `(closes_at)` where `status = 'published'` | Detect assessments that should close |
| `questions_topic_idx` | `questions` | `(topic_tag, cognitive_level)` | Question bank filtered by topic and level |
| `questions_assessment_idx` | `questions` | `(assessment_id, order_index)` | Item render and scoring order |
| `question_indicators_code_idx` | `question_indicators` | `(indicator_code)` | Misconception aggregation by indicator |
| `attempts_student_idx` | `assessment_attempts` | `(student_id, started_at DESC)` | Student result history |
| `attempts_assessment_idx` | `assessment_attempts` | `(assessment_id, status)` | Teacher results and completion counts |
| `attempts_expiry_idx` | `assessment_attempts` | `(expires_at)` where `status = 'in_progress'` | Expire abandoned attempts |
| `attempts_heatmap_idx` | `assessment_attempts` | `(class_id, assessment_id)` include `(student_id, status)` | Class heatmap without touching the heap |
| `answers_attempt_idx` | `student_answers` | `(attempt_id)` include `(question_id, selected_option_id, is_correct)` | Scoring reads and review |
| `results_attempt_idx` | `assessment_results` | `(attempt_id)` | Result page join |
| `results_computed_idx` | `assessment_results` | `(computed_at)` | Export window |
| `retake_pending_idx` | `retake_approvals` | `(student_id, assessment_id)` where `used_by_attempt_id IS NULL` | Retake availability check |

## 6. AI

| Index | Table | Definition | Query served |
| :--- | :--- | :--- | :--- |
| `ai_prompts_active_idx` | `ai_prompts` | `(key)` where `is_active` | Prompt resolution at call time |
| `ai_calls_feature_time_idx` | `ai_calls` | `(feature, created_at DESC)` | Cost and latency review |
| `ai_calls_user_time_idx` | `ai_calls` | `(user_id, created_at DESC)` | Per-student usage view |
| `ai_calls_outcome_idx` | `ai_calls` | `(outcome, created_at DESC)` where `outcome <> 'success'` | Fallback and failure rate for `SM-02` |
| `evaluations_student_idx` | `ai_evaluations` | `(student_id, created_at DESC)` | Student feedback list |
| `evaluations_fallback_idx` | `ai_evaluations` | `(generated_without_ai)` where `generated_without_ai` | Quality review sample |
| `remedial_sets_student_idx` | `remedial_sets` | `(student_id, status)` | Student remedial list |
| `chat_sessions_student_idx` | `chat_sessions` | `(student_id, last_message_at DESC)` | Recent conversations |
| `chat_messages_session_idx` | `chat_messages` | `(session_id, id)` | Thread render in order |
| `material_chunks_module_idx` | `material_chunks` | `(module_id, topic_tag)` | Rebuild and citation resolution |
| `material_chunks_embedding_idx` | `material_chunks` | `hnsw (embedding vector_cosine_ops)` with `m = 16`, `ef_construction = 64` | Top-k retrieval |
| `ai_quotas_scope_idx` | `ai_quotas` | `(scope, scope_id, period_start)` | Quota check before every AI call |

## 7. Analytics, Engagement and Notifications

| Index | Table | Definition | Query served |
| :--- | :--- | :--- | :--- |
| `events_student_time_idx` | `learning_events` | `(student_id, occurred_at DESC)` | Progress projection and activity feed |
| `events_class_type_idx` | `learning_events` | `(class_id, event_type, occurred_at DESC)` | Class engagement summary |
| `events_purge_idx` | `learning_events` | `(occurred_at)` | Retention purge |
| `progress_student_idx` | `student_progress` | `(student_id, status)` | Student progress list |
| `progress_module_idx` | `student_progress` | `(module_id, status)` | Module completion rate |
| `simulation_attempts_student_idx` | `simulation_attempts` | `(student_id, created_at DESC)` | Exploration history |
| `flashcards_student_idx` | `flashcards` | `(student_id)` | Deck list |
| `flashcard_reviews_card_idx` | `flashcard_reviews` | `(flashcard_id, reviewed_at DESC)` | Scheduling the next review |
| `student_badges_student_idx` | `student_badges` | `(student_id, awarded_at DESC)` | Award list |
| `notifications_unread_idx` | `notifications` | `(user_id, read_at, created_at DESC)` | Badge count and inbox |
| `audit_logs_time_idx` | `audit_logs` | `(created_at DESC)` | Administrative review |
| `audit_logs_entity_idx` | `audit_logs` | `(entity_type, entity_id)` | Trace one record across actions |
| `audit_logs_actor_idx` | `audit_logs` | `(actor_user_id, created_at DESC)` | Actions by one administrator |

## 8. Vector Index Details

| Setting | Value | Reason |
| :--- | :--- | :--- |
| Operator class | `vector_cosine_ops` | Embeddings are compared by cosine similarity; queries are normalised at write time |
| Method | HNSW | Better recall at this corpus size than IVF, and no training step to rerun after every publication |
| `m` | 16 | Balanced memory and recall for a corpus below ten thousand chunks |
| `ef_construction` | 64 | Build cost acceptable; publication is not latency-critical |
| `hnsw.ef_search` | 40 at session level for retrieval queries | Recall above 0.95 on the reviewed sample, latency within `NFR-PERF-003` |
| Rebuild | On publication, per module | Chunks are deleted and reinserted inside the publication transaction, so the graph never contains stale text |
| Monitoring | `pg_stat_user_indexes` and a monthly recall sample against the reviewed questions | Detect drift as content grows |

## 9. Maintenance and Anti-Patterns

| Rule | Reason |
| :--- | :--- |
| No index on a column with fewer than three distinct values that is not used as a partial predicate | A boolean scan is cheaper than an index scan |
| No index on `payload`, `metadata` or `criteria` in version 1 | JSONB queries must be justified by a screen before an index is added |
| No index on `students.answers.selected_option_id` | Always accessed through the attempt |
| Drop unused indexes at the milestone review | `pg_stat_user_indexes.idx_scan` near zero for a month is grounds for removal |
| Reindex after a large import | Bulk insert leaves the HNSW graph and btree statistics stale |

## 10. Expected Sizes and Their Effect

| Table | Rows after one academic year | Note |
| :--- | :--- | :--- |
| `users` | about 400 | One school |
| `classes` | about 20 | |
| `class_enrollments` | about 700 | With history |
| `learning_events` | up to 1,000,000 | The only table where volume matters; purge window is in `DATA-LIFECYCLE.md` |
| `student_answers` | about 100,000 | 40 students × 6 assessments × 40 items |
| `notifications` | about 50,000 | One per evaluation and per publication |
| `material_chunks` | under 10,000 | Six modules, section-level chunks |

At these sizes every indexed query is a small index scan; the design deliberately does not
partition or shard, and a partition is not added without evidence from the deployed system.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05