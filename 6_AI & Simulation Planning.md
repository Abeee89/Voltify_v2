

Act as a Senior AI Engineer specializing in Educational AI Systems.



READ:

\- AGENTS.md

\- docs/01-discovery/

\- docs/02-architecture/

\- docs/03-data/

\- docs/04-api/



CREATE:



docs/06-ai/

\- AI-ARCHITECTURE.md

\- LLM-PROVIDER-STRATEGY.md

\- AI-TUTOR-SPEC.md

\- AI-ASSESSMENT-SPEC.md

\- AI-FEEDBACK-SPEC.md

\- RAG-ARCHITECTURE.md

\- PROMPT-ENGINEERING.md

\- KNOWLEDGE-BASE-STRATEGY.md

\- AI-SAFETY-GUARDRAILS.md

\- AI-EVALUATION-PLAN.md

\- AI-COST-AND-RATE-LIMIT.md



REQUIREMENTS:



A. Multi-provider architecture.

B. Provider-independent service layer.

C. Context-aware chatbot.

D. RAG using approved learning materials.

E. Diagnostic assessment feedback.

F. Structured output validation.

G. Prompt versioning.

H. Conversation history.

I. Error handling and provider fallback.

J. Token and cost management.

K. Rate limiting.

L. AI evaluation and quality metrics.



AI TUTOR:

Define how the chatbot understands:

\- Current learning module.

\- Current material.

\- Current simulation.

\- Student question.

\- Relevant retrieved knowledge.



AI FEEDBACK:

Define:

\- Input assessment data.

\- Competency indicator analysis.

\- Weakness identification.

\- Strength identification.

\- Narrative feedback.

\- Learning recommendations.

\- Structured output.

\- Validation rules.



IMPORTANT:

Assessment scoring must remain deterministic.

AI must not invent scores or answer keys.

AI must not claim unsupported student misconceptions.



Create Mermaid data-flow diagrams.



Do not call production LLM APIs.

Do not implement application code.



STOP for AI architecture approval.



