# Database Migration

Stage: 8 — Quality and Deployment Planning
Scope: how schema changes are authored, reviewed, applied and verified across the three Neon
branches, and the forward-only rule that keeps migrations recoverable. The schema is owned by
Drizzle (`platform/db/schema/`); this document governs the generated migrations.
Related: `DEPLOYMENT.md` §4, `BACKUP-RESTORE.md`, `docs/03-data/DATA-LIFECYCLE.md`,
`docs/03-data/DATABASE-DESIGN.md`.

## 1. Schema Source of Truth

- The Drizzle schema in `platform/db/schema/` is the only schema source; a migration is
  generated from it with `drizzle-kit generate`, never hand-written.
- Table, column and constraint names follow `DATA-DICTIONARY.md`; an identifier change to a
  table with data requires a data migration plus a schema migration in one reviewable change.

## 2. Migration Lifecycle

| Step | Command | Gate |
| :--- | :--- | :--- |
| Author | edit the Drizzle schema | milestone chapter scope |
| Generate | `drizzle-kit generate` | diff reviewed against the edited schema |
| Review | migration file reviewed for destructive statements and audit-list impact | G10 plan or G11 closure |
| Apply (dev) | `drizzle-kit migrate` on the dev branch | Merge CI green |
| Verify | idempotency test: re-running the seed produces the same schema | Merge CI |
| Apply (staging) | migrate before the staging deploy | DV-03 |
| Apply (prod) | migrate before the prod promotion | DV-05 + smoke |

## 3. Forward-Only Rule

1. A migration never deletes or rewrites a column that still carries data; a data change is a
   data migration with a backup and a review.
2. Destructive statements (`DROP`, `TRUNCATE`, a column type change that re-encodes data)
   require an ADR (`SDD.md` §14) and a rehearsed restore path.
3. A rolled-back application deploy never rolls back a schema; the corrective migration is
   forward-only.

## 4. Application Order

```
backup (BACKUP-RESTORE.md §3) → apply migrations → verify schema → promote build → smoke
```

This order is enforced by the promotion script of `DEPLOYMENT.md` §3 step 6; a failed
migration aborts before the build is promoted.

## 5. Idempotency and Determinism

- Re-running the seed on a fresh branch yields the same rows: the upsert keys of
  `SEED-DATA-STRATEGY.md` §5 make every seed re-runnable.
- The migration idempotency test (I-03 in `TEST-PLAN.md`) asserts `migrate` twice in a row on
  a disposable branch produces no schema drift.
- `cp_mappings` rows update only while `validation_status = 'provisional'`; once a school
  document closes `BLK-001`, a migration flips the validated rows with the citation recorded
  (`SEED-DATA-STRATEGY.md` §5).

## 6. Migration Hygiene

| Rule | Detail |
| :--- | :--- |
| One concern per migration | A migration that changes two unrelated tables is split |
| Reviewable size | A migration larger than ~200 lines is flagged for review |
| No environment-specific SQL | The same migration file runs on all three branches |
| Audit-list impact | A migration that adds an audited action updates `SECURITY-CHECKLIST.md` §10 in the same change |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-06