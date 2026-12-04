# API Versioning

Stage: 4 — API and Security
Scope: which surfaces carry a version segment, what counts as a compatible change, how a breaking
change is made and retired, and how the contract is enforced by tests.
Related: `API-SPEC.md` §1 (the transport model), `API-ENDPOINT-MAP.md` (the endpoint index that a
change has to update in the same commit), ADR-0003 (three route handlers exist in version 1).

## 1. Versioned Surface

ADR-0003 fixes the HTTP surface at three route handlers: two business handlers and one operational
probe. Version 1 is the initial and current version of all three.

| Path | Version | Kind | Stability | Session |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/v1/tutor/stream` | `v1` | Streamed text (`text/event-stream`) | Stable; shape changes follow §2–§3 | Required, student role |
| `GET /api/v1/exports/attempts` | `v1` | CSV attachment | Stable; additions only inside a version | Required, teacher role with the class ownership predicate |
| `GET /api/v1/health` | `v1 probe` | Deployment probe | Reserved for the deployment plan; not a business contract | None |

The probe answers `{ "ok": true, "data": { "status": "ok", "version": "<release>", "commit": "<sha>" } }`.
It requires no session because a deployment check runs without a user, exposes no configuration
value and no row count, and carries no operation identifier because it implements no requirement.
It appears in `API-ENDPOINT-MAP.md` §1 as the single unindexed surface.

Server actions carry no version segment. They are an internal contract between the rendered form
and the module function of the same deployment, they are not reachable by a third party, and they
change atomically with the release that changes them. `API-SPEC.md` names them by the logical form
`action:<group>.<name>` for documentation only; the generated framework URL is not part of any
contract.

## 2. Compatibility Rules

| Change | Classification |
| :--- | :--- |
| A new optional response field | Compatible |
| A new optional request field with a stated default | Compatible |
| A new endpoint or a new operation identifier | Compatible |
| A new enum member in a response | Breaking for a client that exhausts the enum |
| Removing or renaming a request or response field | Breaking |
| Changing a field type, a unit or the meaning of a value | Breaking |
| Tightening a validation rule so that a previously valid request now fails | Breaking |
| Changing an HTTP status code of an existing error code | Breaking |
| Adding, renaming or removing an error code | Breaking |
| Changing the envelope shape of §1 | Breaking |
| Changing sort order, page size default or cursor semantics | Breaking |
| Adding a required request field | Breaking |

The error catalogue is part of the contract: a client switches on `code`, so a code that
disappears is a removal and a new code is an addition it cannot interpret.

## 3. Change Procedure

For a breaking change:

1. Add the change as a new version handler, for example `/api/v2/<resource>`, in the same module as
   its predecessor, reusing the schemas where they did not change.
2. Keep the previous version working until the retirement decision is recorded; do not delete the
   old handler in the same change that introduces the new one.
3. Update `API-ENDPOINT-MAP.md` and `API-SPEC.md` in the same change, so the index never lists a
   path that does not exist.
4. Record the decision to version, and later the decision to retire, as an ADR with the reason and
   the affected clients.
5. Change the criteria and the test expectations of the affected milestone in
   `docs/10-tasks/` before implementation, because the new version is new work.

For an additive change:

1. Update the response schema, the operand of the operation and the endpoint map.
2. Update the payload example in `API-SPEC.md` §13 when the field appears in one.
3. No version bump, no ADR, no milestone change.

## 4. Deprecation

| Property | Rule |
| :--- | :--- |
| Announcement | A deprecated handler sets the `Deprecation` header to its deprecation date and `Sunset` to the planned removal date |
| Overlap | A deprecated handler stays available for at least one milestone plan cycle, so a client has a release in which to migrate |
| Behaviour | A deprecated handler keeps returning its documented shape exactly; deprecation never changes behaviour |
| Removal | Only after the final planning gate records the retirement decision and the endpoint map has been updated |
| Server actions | Not versioned and not deprecated; a changed action is changed in the release that changes its caller |

## 5. Database and Schema Coupling

- A migration that changes a response shape is a breaking change and follows §3. Renaming a column
  behind an unchanged response field is invisible and is not a version change.
- Migrations are forward-only (`DATABASE-DESIGN.md` §12); there is no rollback migration, so a
  response shape that depends on a new column is released with the migration that adds it.
- A migration and the handler that reads the new column ship together, and the migration is applied
  to every environment before the release, per the restore rule of `DATA-LIFECYCLE.md` §6.
- A field that a client reads is never removed from the database in the same change that removes it
  from the response; the response change is released first.

## 6. Contract Tests

- Each of the two business handlers has a schema test asserting the exact set of response keys and
  the payload types, so an accidental rename fails the test rather than the client.
- Each handler has a test asserting that every code of `API-ERROR-HANDLING.md` §2 that the handler
  can raise is present in the catalogue with the documented status, and that no other code is
  returned.
- The tutor stream test asserts the frame sequence: zero or more `{ delta }` frames, then exactly
  one `{ done: true, message_id, chunk_ids }` frame, and the fallback frame when the provider fails.
- The export test asserts the CSV header row and the column set, which is the contract of the file.
- A response key that gains or loses a member fails a test in the same commit; that is the
  enforcement mechanism for §2, because the contract is checked rather than reviewed.

## 7. Change Log

| Date | Surface | Change | Compatibility | Decision |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-05 | `v1` — `POST /api/v1/tutor/stream`, `GET /api/v1/exports/attempts`, `GET /api/v1/health` | Initial definition of the version 1 surface and the ten-code error catalogue | Initial version; no client exists yet | `API-SPEC.md` and ADR-0003 at gate G4 |

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05
