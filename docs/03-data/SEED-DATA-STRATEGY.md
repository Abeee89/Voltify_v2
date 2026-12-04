# Seed Data Strategy

Stage: 3 — Data Design
Scope: what data exists before a single real student signs in, how it is created, how it is kept
idempotent, and how a demo environment differs from production. No seed file is written in this
stage; this document is the specification the implementation follows.

## 1. Objectives and Non-Goals

| Objective | Non-goal |
| :--- | :--- |
| Every environment can reach a known, reproducible state | Seeding is not a migration; it never alters schema |
| Reference data is complete enough that the application needs no hardcoded catalog | Seeds do not invent curriculum content attributable to the school |
| Demo data supports screenshots, tests and the thesis demonstration | Production never receives demo students, demo attempts or demo evaluations |
| Seeds are idempotent and ordered | Seeds are not a backup or a restore mechanism |

## 2. Seed Tiers

| Tier | Ships to | Content | Failure behaviour |
| :--- | :--- | :--- | :--- |
| Reference | Every environment, including production | Academic year, subject, simulation catalog, badges, prompt versions, enums are types not rows | Abort the deploy; a missing catalog row breaks a feature |
| Demo | Development and staging only | Classes, students, modules, assessments, attempts, evaluations | Abort with a message; demo data is never a deploy dependency |
| Fixtures | Unit and integration tests only | Small, hand-written datasets per test | The test fails |

## 3. Reference Seed Catalog

### Academic year and subject

| Row | Values |
| :--- | :--- |
| `academic_years` | `2025/2026`, `starts_on = 2025-07-14`, `ends_on = 2026-06-30`, `is_active = true` |
| `subjects` | code `DDTK`, name `Dasar-Dasar Teknik Ketenagalistrikan`, phase `E`, active |

### Simulation catalog

Eight rows, one per engine module, each with `engine_version = '1.0.0'` and `is_enabled = true`.

| Key | Indonesian name | Topic tag |
| :--- | :--- | :--- |
| `resistor-color-code` | Kode Warna Resistor | dasar-komponen |
| `ohm-law` | Hukum Ohm | hukum-ohm |
| `series-parallel` | Rangkaian Seri dan Paralel | rangkaian |
| `power-energy` | Daya dan Energi Listrik | daya-energi |
| `meter-reading` | Pembacaan Alat Ukur | pengukuran |
| `cable-sizing` | Pemilihan Penampang Kabel | instalasi |
| `protection-device` | Pengaman Listrik | proteksi |
| `wiring-installation` | Instalasi Penerangan | instalasi |

Topic tags are the six curriculum topics of `CURRICULUM-MAPPING.md` for the core simulations; the
two installation simulations share the installation tag because they belong to one objective.

### Prompt versions

| Key | Version | Active | Purpose |
| :--- | :--- | :--- | :--- |
| `diagnostic-feedback` | 1 | yes | Structured evaluation of an attempt |
| `tutor-socratic` | 1 | yes | Question-led tutoring outside an assessment |
| `tutor-guarded` | 1 | yes | Hint-only mode while an assessment is open |

A prompt row is inserted by migration-adjacent seed only in development; in production the first
version is inserted by a reviewed seed so that `ai_calls.prompt_version` always resolves.

### Badges

| Key | Name | Criteria intent |
| :--- | :--- | :--- |
| `first-module` | Modul Pertama | Complete one module |
| `perfect-quiz` | Nilai Sempurna | Score 100 on an assessment |
| `simulation-explorer` | Penjelajah Simulasi | Interact with all four core simulations |
| `streak-7` | Tujuh Hari | Learn on seven consecutive days |
| `tutor-curious` | Bertanya Aktif | Ask ten tutor questions with grounded answers |

### CP rows

`cp_mappings` receives one provisional row per curriculum element with `validation_status =
'provisional'`. The `cp_code` values are structural identifiers (`CP-DDTK-01` and so on) created by
this project, explicitly not a quotation of an official code. When `BLK-001` closes, the row is
updated in place with the official code, element name and statement, and the status becomes
`validated`. Nothing in the seed asserts a curriculum fact that the school has not confirmed.

### Administrator

One admin account is created from environment variables (`SEED_ADMIN_NAME`,
`SEED_ADMIN_EMAIL`, `SEED_ADMIN_SECRET`), never from a literal secret in the repository. On a
production deploy the script refuses to run if the account already exists, because changing an
administrator's credential is an administrative action, not a seed.

## 4. Demo Seed

| Entity | Volume | Detail |
| :--- | :--- | :--- |
| Teachers | 2 | `guru1`, `guru2` with email addresses on the example domain |
| Students | 30 | Username pattern `siswaNN`, PIN `123456` in development only, `must_change_credential = false` |
| Classes | 2 | `X TITL 1` and `X TITL 2`, one per teacher, same active year |
| Enrollments | 30 | Fifteen per class |
| Modules | 3 | One complete module, one partial, one archival example, each with objectives and sections |
| Assessments | 2 | One pretest, one quiz, ten questions each, four options per question, one correct option |
| Attempts | 12 | Eight submitted with results, two in progress, two expired |
| Evaluations | 8 | Generated through the stub adapter, one marked as fallback |
| Conversations | 3 | One with a simulation snapshot, one in guarded mode |
| Events | about 300 | Spread over the last four weeks, deterministic |
| Notifications | about 40 | Mixed read and unread |

Demo content uses Indonesian text but is authored for demonstration; it is not presented as the
school's approved teaching material.

## 5. Idempotency Keys

| Table | Natural key for upsert | Behaviour on re-run |
| :--- | :--- | :--- |
| `academic_years` | `name` | Update dates, keep one active |
| `subjects` | `code` | Update names |
| `simulations` | `key` | Update version only when the engine version changes |
| `badges` | `key` | Update name and criteria |
| `ai_prompts` | `(key, version)` | Insert if absent; never edit an existing version |
| `cp_mappings` | `(subject_id, cp_code)` | Update only while `validation_status = 'provisional'` |
| `users` | `email` or `username_nisn` | Skip if present, unless `--reset-demo` is passed |
| `classes` | `(academic_year_id, teacher_id, name)` | Skip if present |
| `learning_modules` | `(subject_id, order_index)` | Reset only with `--reset-demo` |

`--reset-demo` deletes demo rows in reverse dependency order, identified by a seed namespace in
the identifier set rather than by pattern matching on names.

## 6. Determinism

1. Identifiers are derived from the namespace UUID and the natural key, so two runs on two machines
   produce identical keys and a diff between environments is meaningful.
2. Relative timestamps are computed from a single `SEED_NOW` value, defaulting to the seed run
   time and overridable so screenshots are reproducible.
3. Random selection uses a seeded generator; a shuffle of answer options uses a seed derived from
   the question identifier.
4. No seed reads a clock inside a loop, and no seed depends on insertion order for correctness.

## 7. Execution

| Command | Environment | Effect |
| :--- | :--- | :--- |
| `npm run db:seed:reference` | Any | Reference catalog only |
| `npm run db:seed:demo` | Development and staging | Reference plus demo dataset |
| `npm run db:seed:demo -- --reset-demo` | Development and staging | Delete and rebuild demo rows |
| `npm run db:seed:demo -- --dry-run` | Development and staging | Report intended inserts and updates |

Guards: the demo script refuses to run when `NODE_ENV = production`, and independently when the
connection string host is not a development or staging Neon branch. The reference script requires
an explicit `--confirm` in production and prints the affected rows.

## 8. Validation After Seeding

| Check | Method |
| :--- | :--- |
| Reference counts | Assert one academic year active, one subject, eight simulations, five badges, three active prompts |
| Structural integrity | Assert every enabled simulation has at least one module link in demo data and every assessment has ten questions with four options |
| Answer-key invariant | Assert exactly one correct option per question across the demo dataset |
| Determinism | Run the demo seed twice and compare a checksum of the row count and identifier set |
| Isolation | Assert no demo student exists in a production-like branch before the guard test passes |

These checks are part of the integration suite, so a seed that silently produces a broken fixture
fails the build rather than the demonstration.

## 9. Environment and Blocker Interaction

| Blocker | Effect on seeds |
| :--- | :--- |
| `BLK-001` | CP rows stay `provisional`; module objectives reference them without asserting official codes |
| `BLK-002` | No school module text is seeded; only platform-authored demonstration content |
| `BLK-003` | No provider key is seeded; the stub adapter serves demo evaluations and every one is marked accordingly |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05