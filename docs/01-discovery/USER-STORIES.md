# User Stories

Stage: 1 — Discovery
Identifier scheme: `US-<DOMAIN>-<NNN>` (`DOCUMENTATION-STANDARDS.md` §3). Each story names the
requirements it is realised by; `Priority:` is the highest priority among those mapped
requirements (`MUST` dominates `SHOULD`, which dominates `MAY`), quoted from the PRD rows in
`PRD.md` §3. Acceptance criteria are story-level tests; requirement-level acceptance criteria
remain authoritative in the PRD.

## Student

US-AUTH-001
As a `Kelas X` student without a personal email address, I want to sign in with my username or NISN and a PIN so that I can start learning on my phone without creating an email account.
Mapped requirements: FR-AUTH-002
Priority: MUST
Acceptance criteria:
- Signing in with username and PIN reaches the student dashboard.
- Signing in with an NISN in the username field reaches the same dashboard for the same account.
- A wrong PIN returns one generic failure message that does not reveal whether the account exists.

US-AUTH-002
As a student, I want to join my class with the code my teacher writes on the board so that the class, its modules and its assessments appear for me.
Mapped requirements: FR-AUTH-003, FR-CLASS-002
Priority: MUST
Acceptance criteria:
- A valid active code enrolls me exactly once and shows the class name and teacher name.
- Retyping the same code does not create a second enrollment.
- An expired or deactivated code is rejected with "Kode kelas sudah tidak berlaku".

US-LEARN-001
As a student, I want to browse the six electricity topics as ordered modules so that I know what to study next.
Mapped requirements: FR-LEARN-001, FR-LEARN-005
Priority: MUST
Acceptance criteria:
- The module list groups all six topics and opens the first incomplete module by default.
- Finishing the last section marks the module complete once and unlocks the next module link.
- A module I have not reached is still listed, so I can see the whole subject.

US-LEARN-002
As a student, I want each module to state its learning objective and show diagrams and formulas properly so that I understand what I am supposed to be able to do.
Mapped requirements: FR-LEARN-002, FR-LEARN-003
Priority: MUST
Acceptance criteria:
- Every module opens with at least one `Tujuan Pembelajaran` statement.
- The CP reference is shown with the `REQUIRING SCHOOL VALIDATION` marker while the official document is unavailable.
- A formula in the module renders typeset, and an embedded SVG renders without a network request.

US-SIM-001
As a student, I want to change a resistor's colour bands, supply voltage and power rating and immediately see the consequence so that Ohm's law stops being an abstraction.
Mapped requirements: FR-SIM-002, FR-SIM-006
Priority: MUST
Acceptance criteria:
- Selecting bands and voltage updates resistance, tolerance and safe current in the same interaction.
- Exceeding the power rating plays the burnout sequence instead of showing an error dialog.
- The formula panel names `P = V² / R` and shows the values substituted into it.

US-SIM-002
As a student, I want to switch a circuit between series, parallel and mixed and watch the branch currents so that I can see why parallel resistance is not added like series resistance.
Mapped requirements: FR-SIM-004
Priority: MUST
Acceptance criteria:
- Current particles move proportionally to the computed branch current in each mode.
- The live KCL and KVL readouts balance at every node and loop within the stated tolerance.
- Opening a branch switch zeroes that branch current and updates the other branches.

US-SIM-003
As a student, I want to test cable cross-sections against the load and length and see the conductor heat up so that I understand why ampacity matters before I work in the workshop.
Mapped requirements: FR-SIM-005, FR-EXTRA-004
Priority: MUST
Acceptance criteria:
- The simulation shows voltage drop percentage and the `I_b ≤ I_n ≤ I_z` verdict for the chosen combination.
- An unsafe combination is flagged before any animation plays.
- The conductor's heat colour changes with the computed current density.

US-SIM-004
As a student, I want to overload, short and leak current in a protection simulation so that I can tell a thermal trip from a magnetic trip and understand what an ELCB protects.
Mapped requirements: FR-SIM-003
Priority: MUST
Acceptance criteria:
- A sustained overload trips the MCB after the bimetal delay; a short circuit trips it immediately.
- A leakage above 30 mA trips the ELCB and leaves the MCB closed.
- The internal cross-section animation matches the trip type that occurred.

US-SIM-005
As a student, I want to practise with a virtual multimeter and a single-phase wiring diagram so that I make my probe and wiring mistakes here rather than on school equipment.
Mapped requirements: FR-SIM-008, FR-SIM-009, FR-SIM-010
Priority: SHOULD
Acceptance criteria:
- Measuring voltage in resistance mode blows the simulated meter fuse and explains why.
- Wiring phase to neutral trips the simulated MCB and highlights the conductor by PUIL colour.
- The kWh register advances in proportion to active power for the selected load.

US-ASSESS-001
As a student, I want to take the pretest, the topic quiz and the posttest in the same place so that I can measure my own progress across the term.
Mapped requirements: FR-ASSESS-003, FR-ASSESS-005
Priority: MUST
Acceptance criteria:
- Each of the three assessment types is visibly labelled before I start.
- Reopening an assessment I already started resumes that attempt rather than creating a second one.
- When the server clock passes the time limit, the attempt is submitted automatically.

US-ASSESS-002
As a student, I want to see my exact score and review which items I got wrong so that I can trust the result and learn from the review.
Mapped requirements: FR-ASSESS-006, FR-ASSESS-007
Priority: MUST
Acceptance criteria:
- The score shown equals the stored server score with no client-side recomputation.
- Before the assessment closes I see my own selections but not the answer keys.
- After it closes I see the keys and the diagnosis attached to the option I chose.

US-AI-001
As a student, I want a written explanation of what I misunderstood after an assessment so that I know what to fix instead of only knowing my mark.
Mapped requirements: FR-AI-004, FR-AI-005, FR-AI-006
Priority: MUST
Acceptance criteria:
- The feedback opens with an achievement summary, names the specific misconception behind each wrong option, recommends a module or simulation, and offers remedial practice.
- The feedback references the attempt it belongs to and remains readable later from my history.
- The feedback never states a score different from the stored score.

US-AI-002
As a student, I want a short set of follow-up questions on my weakest topic so that I can repair the misconception immediately.
Mapped requirements: FR-AI-010
Priority: MUST
Acceptance criteria:
- The recommendation deep-links to two or three items that all share my weakest topic tag.
- The remedial set becomes startable only after my teacher approves it.
- Completing the remedial set updates my weak-topic record.

US-AI-003
As a student studying at home, I want to ask the tutor about the page and simulation I am looking at so that the answer is about my actual problem.
Mapped requirements: FR-AI-007, FR-AI-008, FR-SIM-007
Priority: MUST
Acceptance criteria:
- The chat panel opens from any module or simulation page and can be collapsed without losing the conversation.
- The answer arrives incrementally and refers to the current module and parameter values.
- Asking from a simulation page pre-fills the question context with the current simulation state.

US-AI-004
As a student, I want the tutor to refuse to give me the answer during a live assessment so that the platform helps me learn instead of helping me cheat.
Mapped requirements: FR-AI-009
Priority: MUST
Acceptance criteria:
- While an attempt is open, asking for the correct option returns a refusal plus a hint and no option letter.
- The refusal is recorded in the conversation log with the active attempt identifier.
- After the attempt is submitted, the same question is answered normally.

US-NOTIF-001
As a student, I want to be told when my AI feedback is ready so that I do not have to keep refreshing the results page.
Mapped requirements: FR-NOTIF-001
Priority: SHOULD
Acceptance criteria:
- One unread notification appears after the evaluation is stored.
- Following the notification opens the evaluation it references.
- The notification does not appear when feedback generation failed.

US-NOTIF-002
As a student, I want to be told when my teacher publishes a new assessment so that I do not miss the deadline.
Mapped requirements: FR-NOTIF-002
Priority: SHOULD
Acceptance criteria:
- A notification appears for every student actively enrolled in the target class.
- Students in other classes receive nothing.
- The notification names the assessment type and its closing time.

US-EXTRA-001
As a student, I want to keep private notes on a module so that my own summary is where I need it when I revise.
Mapped requirements: FR-EXTRA-001
Priority: SHOULD
Acceptance criteria:
- A saved note reappears in place when I reopen the module.
- No other student or teacher can read the note through any route.
- Clearing the note removes it from the module on the next visit.

US-EXTRA-002
As a student, I want to turn module content into flashcards and review them so that I can practise recall in short sessions.
Mapped requirements: FR-EXTRA-002
Priority: SHOULD
Acceptance criteria:
- A flashcard created from a module stores front and back text and appears in my review queue.
- Marking a card known removes it from the current queue.
- The queue survives a logout and a new login.

US-EXTRA-003
As a student, I want to earn badges for demonstrated competence so that progress feels visible across the term.
Mapped requirements: FR-EXTRA-003
Priority: SHOULD
Acceptance criteria:
- A defined achievement inserts its badge once and announces it once.
- The badge list shows earned badges with their award date.
- Badges never change a score or an assessment result.

US-ANALYTICS-001
As a student, I want to see my own progress, activity and past feedback in one place so that I can decide what to revise.
Mapped requirements: FR-ANALYTICS-001, FR-ANALYTICS-003, FR-ANALYTICS-005
Priority: MUST
Acceptance criteria:
- The progress view lists module completion and every submitted attempt with score and date.
- My accumulated reading time and simulation interactions are visible to me.
- Reopening a past evaluation reproduces it unchanged.

## Teacher

US-AUTH-003
As a teacher, I want to sign in with my email and password and see only my own classes so that student results stay private to me.
Mapped requirements: FR-AUTH-001, FR-AUTH-005
Priority: MUST
Acceptance criteria:
- Valid credentials open the teacher dashboard listing only classes I own.
- Requesting another teacher's class by its identifier returns a forbidden response.
- A student session cannot open any teacher route.

US-CLASS-001
As a teacher, I want to generate a class code with an expiry date so that students can join quickly and the code stops working when the term ends.
Mapped requirements: FR-CLASS-001, FR-CLASS-002
Priority: MUST
Acceptance criteria:
- Generating a code yields a value that is unique across all classes and is shown once after creation.
- An expiry date and an active toggle are stored with the code.
- A join attempt after expiry is refused with the dedicated expired-code message.

US-CLASS-002
As a teacher, I want to rotate a class code without losing my roster so that a leaked code cannot add strangers mid-term.
Mapped requirements: FR-CLASS-006
Priority: SHOULD
Acceptance criteria:
- The previous code stops working immediately after rotation.
- All existing enrollments remain unchanged.
- Students who try the old code are told to ask their teacher for the new one.

US-CLASS-003
As a teacher, I want to see my roster with enrollment dates and last activity and remove a wrong entry so that the class list matches reality.
Mapped requirements: FR-CLASS-003, FR-CLASS-005
Priority: MUST
Acceptance criteria:
- Each row shows the enrollment date and last activity to the minute.
- Removing an enrollment does not delete that student's attempts or evaluations.
- Re-adding the same student does not duplicate the enrollment.

US-LEARN-003
As a teacher, I want to author and publish module content with its learning objective so that what students read matches what I teach.
Mapped requirements: FR-LEARN-006
Priority: MUST
Acceptance criteria:
- A module saves as unpublished and stays invisible to students.
- Publishing makes it visible to enrolled students on their next page load.
- Unpublishing removes it from the student list without deleting the content.

US-ASSESS-003
As a teacher, I want to write multiple-choice items with a topic tag, a cognitive level and a diagnosis for every wrong option so that a wrong answer becomes usable diagnostic evidence.
Mapped requirements: FR-ASSESS-001, FR-ASSESS-002
Priority: MUST
Acceptance criteria:
- Saving an item without a topic tag or cognitive level is refused with a field-level message.
- Saving an item with an empty distractor diagnosis is refused.
- The saved item lists one diagnosis per wrong option in the item preview.

US-ASSESS-004
As a teacher, I want to publish an assessment to one class with a closing time so that the right students see it at the right moment.
Mapped requirements: FR-ASSESS-004
Priority: MUST
Acceptance criteria:
- After publishing, every actively enrolled student of the class can start it and no other student can.
- Unpublishing before the closing time prevents new attempts.
- The closing time is enforced by the server, not the browser.

US-ASSESS-005
As a teacher, I want to see which options my class chose per item so that I can reteach the misconception the class actually holds.
Mapped requirements: FR-ASSESS-010, FR-ASSESS-008
Priority: SHOULD
Acceptance criteria:
- Each item reports the count and share of students per option.
- The counts sum to the number of submitted attempts.
- I can filter my question bank by topic tag and cognitive level when building the next assessment.

US-ASSESS-006
As a teacher, I want to approve the AI-recommended remedial questions before a student receives them so that no unreviewed content reaches my class.
Mapped requirements: FR-AI-010
Priority: MUST
Acceptance criteria:
- The recommended remedial set appears in my approval queue with the source item and topic.
- Approval releases it to that student only.
- Rejection leaves the student without the remedial set and records the decision.

US-ASSESS-007
As a teacher, I want to grant or refuse a retake deliberately so that a second attempt is a pedagogical decision rather than a student option.
Mapped requirements: FR-ASSESS-009
Priority: SHOULD
Acceptance criteria:
- A submitted attempt cannot be resubmitted by the student.
- A granted retake creates a new attempt and keeps the earlier score in history.
- A refused retake leaves the result unchanged and shows the student the refusal.

US-ANALYTICS-002
As a teacher, I want a misconception heatmap for my class so that I can spend the next lesson on the topic that is actually broken.
Mapped requirements: FR-ANALYTICS-002
Priority: MUST
Acceptance criteria:
- The heatmap reports, per topic tag, the share of wrong answers in the selected class.
- Selecting a cell lists the items and the number of attempts behind it.
- Only students enrolled in my class contribute to the values.

US-ANALYTICS-003
As the research student and as a teacher, I want to export pretest and posttest scores as CSV so that I can compute N-Gain without manual transcription.
Mapped requirements: FR-ANALYTICS-004
Priority: MUST
Acceptance criteria:
- The export contains one row per attempt with student identifier, assessment type, score and item-level correctness.
- The file opens as CSV with a header row.
- Exported rows match the stored attempts of the selected class and date range exactly.

US-NOTIF-003
As a teacher, I want to be reminded before a class code expires so that I can rotate it instead of discovering it dead during a lesson.
Mapped requirements: FR-NOTIF-003
Priority: SHOULD
Acceptance criteria:
- Exactly one reminder arrives three days before expiry.
- The reminder names the class and the expiry date.
- Extending the expiry date before it lapses produces no reminder for the old date.

## Admin

US-ADMIN-001
As an admin, I want to create and deactivate teacher accounts so that staff turnover does not leave live credentials behind.
Mapped requirements: FR-ADMIN-001
Priority: MUST
Acceptance criteria:
- A deactivated teacher can no longer authenticate.
- Reactivating the account restores access to the same classes, modules and questions.
- The account list shows the current state of every account.

US-ADMIN-002
As an admin, I want to create student accounts and reset a forgotten PIN so that a student is never locked out for a whole term.
Mapped requirements: FR-ADMIN-002, FR-AUTH-006
Priority: MUST
Acceptance criteria:
- Creating a student with an existing `username_nisn` is refused with a clear conflict message.
- An issued temporary PIN authenticates once and must be changed before any other action.
- Resetting a PIN does not delete any attempt or evaluation.

US-ADMIN-003
As an admin, I want to maintain academic years, classes and the CP mapping so that every module traces to an approved curriculum row.
Mapped requirements: FR-ADMIN-003, FR-LEARN-002
Priority: MUST
Acceptance criteria:
- Academic years and classes can be created, edited and deactivated.
- A module can reference only an active CP mapping row.
- Deactivating a mapping row does not silently alter an existing module's stored reference.

US-ADMIN-004
As an admin, I want to watch AI request volume, token use and failures so that the project stays inside its budget.
Mapped requirements: FR-ADMIN-004, FR-AI-013
Priority: SHOULD
Acceptance criteria:
- The usage view reports request count, token totals and failures per provider for a chosen date range.
- An account that exceeded its quota is flagged.
- A request that exceeds quota is refused before the provider is called.

US-AUTH-004
As the system owner, I want repeated failed sign-ins to lock an account briefly so that PIN guessing against student accounts is impractical.
Mapped requirements: FR-AUTH-007
Priority: SHOULD
Acceptance criteria:
- Five failures inside ten minutes lock the account for ten minutes.
- The lock response states when a retry is possible.
- A successful sign-in after the lock clears the counter.

## Coverage Note

Every `FR-` identifier defined in `PRD.md` §3 is referenced by at least one story in this file
or by a scope bullet in `SCOPE.md`; the identifiers that appear only in `SCOPE.md` are the
plumbing requirements (session handling, multi-class capacity, engine internals, provider
plumbing) that have no independent user-facing story.

---

Status: APPROVED
Owner: Research Student
Last Updated: 2026-12-05