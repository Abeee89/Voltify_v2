

Act as a Senior Database Architect specializing in PostgreSQL.



TASK:

Design the complete database architecture.



READ:

\- AGENTS.md

\- docs/01-discovery/

\- docs/02-architecture/



DATABASE:

Neon PostgreSQL.

Drizzle ORM.



CREATE:



docs/03-data/

\- DATABASE-DESIGN.md

\- ERD.md

\- ERD.mmd

\- DATA-DICTIONARY.md

\- DATABASE-CONSTRAINTS.md

\- INDEXING-STRATEGY.md

\- DATA-LIFECYCLE.md

\- SEED-DATA-STRATEGY.md



REQUIRED ENTITIES:



\- Users

\- Sessions

\- Classes

\- Class Codes

\- Class Members

\- Subjects

\- Learning Modules

\- Learning Materials

\- Learning Objectives

\- Simulations

\- Simulation Attempts

\- Assessments

\- Questions

\- Question Options

\- Question Indicators

\- Assessment Attempts

\- Student Answers

\- Assessment Results

\- AI Feedback

\- AI Conversations

\- AI Messages

\- Learning Progress

\- Notifications

\- Audit Logs



REQUIREMENTS:



1\. Define entity relationships.

2\. Define primary and foreign keys.

3\. Define unique constraints.

4\. Define indexes.

5\. Define enums and status fields.

6\. Define data ownership.

7\. Define cascading behavior.

8\. Define transactional requirements.

9\. Define migration strategy.

10\. Define data retention strategy.

11\. Consider pgvector if required by the approved RAG design.



IMPORTANT:



\- Separate student answers from correct answers.

\- Protect answer keys.

\- Maintain assessment history.

\- Support multiple classes.

\- Support teacher ownership.

\- Prevent unauthorized cross-class access.

\- Keep AI feedback traceable to assessment attempts.



Validate the ERD for normalization and consistency.



Do not generate production migrations or modify the database.



STOP for database design approval.



