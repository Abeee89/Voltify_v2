

Act as a Senior Backend Architect and Application Security Engineer.



READ:

\- AGENTS.md

\- docs/01-discovery/

\- docs/02-architecture/

\- docs/03-data/



CREATE:



docs/04-api/

\- API-SPEC.md

\- AUTH-RBAC.md

\- API-ERROR-HANDLING.md

\- API-VERSIONING.md

\- API-ENDPOINT-MAP.md



docs/11-quality/

\- SECURITY-CHECKLIST.md



DEFINE:



1\. Authentication endpoints.

2\. Class management endpoints.

3\. Student enrollment endpoints.

4\. Material management endpoints.

5\. Assessment endpoints.

6\. Question bank endpoints.

7\. Assessment submission endpoints.

8\. Assessment results endpoints.

9\. AI feedback endpoints.

10\. AI Tutor endpoints.

11\. Simulation endpoints where server persistence is required.

12\. Learning analytics endpoints.

13\. Admin endpoints.



For each endpoint define:

\- Method.

\- Path.

\- Role permissions.

\- Request schema.

\- Response schema.

\- Validation rules.

\- Error cases.

\- Rate limits where applicable.



SECURITY:

\- Server-side RBAC.

\- Session validation.

\- Input validation.

\- Rate limiting.

\- CSRF considerations.

\- Secure cookie handling.

\- API key protection.

\- Prompt injection defense.

\- Data access isolation.

\- Audit logging.



Do not implement endpoints.



STOP for API and security review.



