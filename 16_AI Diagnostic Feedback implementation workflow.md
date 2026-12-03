

Act as a Senior AI Assessment Engineer and Educational Evaluator.



TASK:

Implement the assigned AI Diagnostic Feedback chapter.



OBJECTIVE:

Generate personalized narrative learning feedback

from deterministic multiple-choice assessment results.



INPUT:

\- Assessment score.

\- Student answers.

\- Correct answers or server-calculated correctness.

\- Competency indicators.

\- Learning objectives.

\- Relevant learning materials.



RULES:



1\. Scoring must be deterministic.

2\. LLM must never calculate or modify official scores.

3\. LLM must not invent student performance data.

4\. Identify strengths using actual evidence.

5\. Identify weaknesses using indicator-level evidence.

6\. Recommendations must map to available materials.

7\. Use structured and validated output.

8\. Support unavailable or insufficient evidence.

9\. Keep feedback age-appropriate.

10\. Use Indonesian language.



OUTPUT:



\- Overall learning summary.

\- Demonstrated strengths.

\- Improvement areas.

\- Evidence-based explanations.

\- Learning recommendations.

\- Suggested practice activities.



Add automated tests for:

\- Missing data.

\- Invalid AI output.

\- Unsupported conclusions.

\- Correct indicator mapping.

\- Provider failure.



Update documentation and report actual test results.



