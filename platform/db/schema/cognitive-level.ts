import { pgEnum } from 'drizzle-orm/pg-core';

/** `cognitive_level` — diagnostic weight for analytics, never a gate (`DATABASE-CONSTRAINTS.md` §2). */
export const cognitiveLevel = pgEnum('cognitive_level', ['c1', 'c2', 'c3', 'c4']);
