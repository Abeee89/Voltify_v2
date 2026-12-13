# AGENTS.md

# Project: AI-Powered Electrical Learning Platform

## 1. Project Context

This project is a web-based E-Learning platform for Basic Electricity
at SMK Nasional Berbah, Indonesia.

Target users:
- Admin
- Teacher
- Student

The platform integrates:
- Curriculum-based learning materials
- Interactive electrical simulations
- Multiple-choice assessments
- AI-generated diagnostic feedback
- Context-aware AI tutoring
- Learning analytics

The application is developed using a documentation-first,
milestone-based engineering workflow.

## 2. Language Standards

- All technical documentation MUST use English.
- All source code, variable names, functions, classes, and comments
  MUST use English.
- API names and database identifiers MUST use English.
- User-facing educational content MUST use Indonesian.
- AI Tutor responses MUST use Indonesian by default.
- Commit messages MUST use English.

## 3. Technology Constraints

Preferred baseline:
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Neon PostgreSQL
- Drizzle ORM
- Better Auth
- Zod
- Vercel AI SDK or compatible provider adapters
- Motion
- SVG / React-based simulations
- Vitest
- Playwright

Rules:
- Neon PostgreSQL is mandatory.
- Multi-provider LLM architecture is required.
- Authentication must support Admin, Teacher, and Student.
- Students must be able to join classes using teacher-generated
  unique class codes.
- Use server-side RBAC.
- Keep AI provider credentials server-side.
- Use deterministic calculations for electrical engineering.
- Never delegate electrical calculations or assessment scoring
  to an unconstrained LLM.
- Do not replace approved technologies without an ADR and approval.

## 4. Educational Requirements

- Follow the school's approved CP and ATP.
- Maintain traceability between learning objectives, materials,
  assessments, and simulations.
- All technical electrical formulas must be validated.
- Simulation results must be mathematically deterministic.
- Learning content must be understandable for Grade X students.
- AI responses must be grounded in approved learning materials.
- AI must not fabricate curriculum references or technical standards.

## 5. AI Engineering Rules

- Use a provider-independent AI service layer.
- Support multiple LLM providers.
- Separate AI Tutor from AI Assessment services.
- Implement RAG for learning-material retrieval.
- Validate and sanitize model outputs.
- Use structured output schemas where appropriate.
- Apply rate limits and usage controls.
- Do not expose API keys to the client.
- Maintain prompt versioning.
- Log AI evaluation metadata without unnecessarily storing
  sensitive personal information.
- Provide graceful error handling and fallback behavior.

## 6. Development Workflow

Every feature MUST follow:

1. Discovery
2. Specification
3. Planning
4. Approval
5. Implementation
6. Testing
7. Code Review
8. Documentation Update
9. Acceptance
10. Progress Update

Do not skip approval gates.

## 7. Planning Mode Rules

During planning:
- Inspect existing project files.
- Read relevant documentation.
- Identify dependencies and blockers.
- Analyze implementation risks.
- Create or update specifications.
- Break work into small tasks.
- Define acceptance criteria.
- Define test cases.
- Identify documentation changes.

Planning mode MUST NOT:
- Implement application features.
- Modify production source code.
- Run database migrations.
- Install dependencies without approval.
- Start another milestone automatically.

Planning output must be reviewed and approved before Build Mode.

## 8. Build Mode Rules

During implementation:
- Follow the approved specification.
- Implement only the assigned milestone and chapter.
- Avoid unrelated refactoring.
- Keep changes small and reviewable.
- Follow existing architecture.
- Use strict TypeScript.
- Validate external input with schemas.
- Implement appropriate error handling.
- Add tests for new functionality.
- Update relevant documentation.
- Never silently change architectural decisions.

If a blocking ambiguity is discovered:
- Stop the affected implementation.
- Document the issue.
- Explain its impact.
- Request clarification or approval.

## 9. Testing Mode Rules

Every implementation must be tested.

Required where applicable:
- Type checking
- Linting
- Unit tests
- Integration tests
- E2E tests
- Security checks
- Database validation
- AI response evaluation
- Simulation calculation validation

Never claim a test passed unless it was actually executed
and the result was verified.

Distinguish:
- PASS
- FAIL
- PARTIAL
- BLOCKED
- NOT RUN
- DEFERRED

## 10. Database Rules

- Use Neon PostgreSQL.
- Maintain schema using Drizzle ORM.
- All schema changes require migrations.
- Do not modify production data casually.
- Use foreign keys and appropriate indexes.
- Apply transactional operations where necessary.
- Enforce authorization at the server layer.
- Do not rely on UI restrictions for data security.

## 11. Code Quality

- Prefer modular and reusable components.
- Avoid unnecessary abstraction.
- Avoid duplicated business logic.
- Keep components focused.
- Separate UI, business logic, and data access.
- Use clear naming conventions.
- Avoid `any` unless explicitly justified.
- Avoid hardcoded secrets.
- Avoid unnecessary dependencies.

## 12. Documentation Rules

Documentation is part of the deliverable.

Whenever implementation changes:
- Update the affected specification.
- Update API documentation if applicable.
- Update database documentation if applicable.
- Update workflow diagrams if applicable.
- Update test documentation.
- Update progress tracking.
- Record architectural changes in ADR.

Do not mark documentation complete if it is outdated.

## 13. Milestone Management

- Every milestone must have an implementation plan.
- Every chapter must have a bounded scope.
- Every task must have a unique identifier.
- Every task must have acceptance criteria.
- Every milestone must have a test report.
- Every milestone must have a completion report.
- Never mark a milestone complete while required tests
  or acceptance criteria remain unresolved.

## 14. Git Rules

- Use meaningful commit messages.
- Do not commit secrets or environment files.
- Do not rewrite user changes without permission.
- Do not force push.
- Inspect Git status before modifying files.
- Keep milestone changes logically separated.

## 15. Final Response Format

At the end of every task, report:

1. Summary
2. Files Created
3. Files Modified
4. Implementation Details
5. Tests Executed
6. Test Results
7. Known Issues
8. Documentation Updates
9. Remaining Tasks
10. Recommended Next Step

Always report the actual state of the repository.
Never claim completion without evidence.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
