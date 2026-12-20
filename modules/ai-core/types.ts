/*
 * AI Core shared types. Plain TypeScript only: importing this file never touches the database,
 * the environment or a provider, so the contract suite can inject fakes.
 */

export type AiRole = 'admin' | 'teacher' | 'student';

/** The caller context every module function receives first (`MODULE-MAP.md` §3). */
export interface AiActor {
  readonly userId: string;
  readonly role: AiRole;
}

/** The subset of `retrieveChunks` output the pipelines need. */
export interface RetrievedChunk {
  readonly id: string;
  readonly moduleId: string;
  readonly sectionId: string;
  readonly headingPath: string;
  readonly topicTag: string;
  readonly content: string;
}

/** The subset of an `ai_prompts` row the pipelines need. */
export interface PromptTemplate {
  readonly key: string;
  readonly version: number;
  readonly template: string;
}

export type QuotaFeature = 'feedback' | 'tutor' | 'remedial';