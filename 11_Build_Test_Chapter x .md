

Act as a Senior QA Engineer.



TASK:

Test \[CHAPTER\_ID] - \[CHAPTER\_NAME].



READ:

\- AGENTS.md

\- Chapter implementation plan.

\- Feature specification.

\- Acceptance criteria.

\- Existing test files.



TEST SCOPE:



1\. Functional testing.

2\. Input validation.

3\. Business logic validation.

4\. Authorization and permission checks.

5\. Error handling.

6\. Edge cases.

7\. Database integration where applicable.

8\. Regression testing.



EXECUTE:



\- TypeScript type checking.

\- Linting.

\- Unit tests.

\- Integration tests.

\- E2E tests where applicable.



SPECIAL VALIDATION:



For electrical simulations:

\- Validate mathematical formulas.

\- Test boundary values.

\- Test invalid inputs.

\- Compare expected and actual outputs.



For AI modules:

\- Validate structured outputs.

\- Check grounding against learning materials.

\- Check hallucination risks.

\- Check error and timeout handling.

\- Check prompt injection protections.



For assessment:

\- Verify deterministic scoring.

\- Verify answer-key protection.

\- Verify competency indicator mapping.

\- Verify AI feedback consistency.



OUTPUT:



Create:

\- TEST-REPORT.md

\- BUG-REPORT.md if issues exist.

\- Updated task status.



CLASSIFY RESULTS:



PASS

FAIL

PARTIAL

BLOCKED

NOT RUN

DEFERRED



Do not fix unrelated features.



If a critical failure exists:

\- Document reproduction steps.

\- Identify affected components.

\- Explain the impact.

\- Recommend a fix.



Do not mark the chapter accepted unless its required

acceptance criteria are satisfied.



STOP after reporting test results.



