/*
 * Prompt registry (`ADR-0005`): versioned prompt templates.
 *
 * This registry provides:
 * - `getPrompt(key | key@version)`: resolves prompt template by key or version
 * - `registerPrompt(key, version, template, changeNote)`: creates a new version
 * - `activatePrompt(key, version)`: sets a version as active
 *
 * Versioning rules:
 * - Only one version can be active per key
 * - Versions are consecutive integers (1, 2, 3, ...)
 * - Editing a prompt creates a new version; old version remains readable
 * - A retired version is never resolved by a new call
 *
 * @see docs/02-architecture/adr/ADR-0005
 * @see docs/06-ai/PROMPT-ENGINEERING.md
 * @see docs/02-architecture/SDD.md §8.1
 */

import { eq, and } from 'drizzle-orm';
import { db } from '@/platform/db/client';
import { aiPrompts } from '@/platform/db/schema';
import type { AiPrompt, NewAiPrompt } from '@/platform/db/schema/ai-prompts';

/**
 * Get a prompt template by key or version.
 *
 * - `key` resolves to the single active version
 * - `key@N` resolves to version N
 * - Returns null if not found
 *
 * @param keyOrVersion - Prompt key (e.g., 'diagnostic-feedback') or versioned key (e.g., 'diagnostic-feedback@1')
 * @returns The prompt template or null if not found
 */
export async function getPrompt(
  keyOrVersion: string
): Promise<AiPrompt | null> {
  const [key, versionStr] = keyOrVersion.split('@');

  if (!versionStr) {
    // Resolve to active version
    const [activePrompt] = await db
      .select()
      .from(aiPrompts)
      .where(and(eq(aiPrompts.key, key), eq(aiPrompts.isActive, true)))
      .limit(1);

    return activePrompt || null;
  }

  // Resolve to specific version
  const version = parseInt(versionStr, 10);
  if (isNaN(version)) {
    return null;
  }

  const [prompt] = await db
    .select()
    .from(aiPrompts)
    .where(and(eq(aiPrompts.key, key), eq(aiPrompts.version, version)))
    .limit(1);

  return prompt || null;
}

/**
 * Register a new prompt version.
 *
 * Creates a new version with consecutive numbering.
 * The old version remains readable.
 *
 * @param key - Prompt key (e.g., 'diagnostic-feedback')
 * @param version - Version number (must be consecutive)
 * @param template - Prompt template text
 * @param changeNote - Description of changes (optional)
 * @returns The created prompt version
 * @throws Error if version is not consecutive or key already has an active version
 */
export async function registerPrompt(
  key: string,
  version: number,
  template: string,
  changeNote?: string
): Promise<AiPrompt> {
  // Check if key already has an active version
  const [existingActive] = await db
    .select()
    .from(aiPrompts)
    .where(and(eq(aiPrompts.key, key), eq(aiPrompts.isActive, true)))
    .limit(1);

  if (existingActive) {
    throw new Error(
      `Cannot create new version ${version} for key "${key}": version ${existingActive.version} is still active. Activate a different version first.`
    );
  }

  // Check if version already exists
  const [existing] = await db
    .select()
    .from(aiPrompts)
    .where(and(eq(aiPrompts.key, key), eq(aiPrompts.version, version)))
    .limit(1);

  if (existing) {
    throw new Error(
      `Prompt version ${version} for key "${key}" already exists. Use a different version number.`
    );
  }

  // Create new version
  const newPrompt: NewAiPrompt = {
    key,
    version,
    template,
    isActive: false, // New version is not active by default
    changeNote: changeNote || 'No change note provided',
  };

  const [created] = await db
    .insert(aiPrompts)
    .values(newPrompt)
    .returning();

  if (!created) {
    throw new Error('Failed to create prompt version');
  }

  return created;
}

/**
 * Activate a prompt version.
 *
 * Sets a specific version as active. Only one version can be active at a time.
 *
 * @param key - Prompt key
 * @param version - Version number to activate
 * @returns The activated prompt version
 * @throws Error if version not found or key already has an active version
 */
export async function activatePrompt(
  key: string,
  version: number
): Promise<AiPrompt> {
  // Check if version exists
  const [existing] = await db
    .select()
    .from(aiPrompts)
    .where(and(eq(aiPrompts.key, key), eq(aiPrompts.version, version)))
    .limit(1);

  if (!existing) {
    throw new Error(
      `Prompt version ${version} for key "${key}" not found.`
    );
  }

  // Deactivate all versions for this key
  await db
    .update(aiPrompts)
    .set({ isActive: false })
    .where(eq(aiPrompts.key, key));

  // Activate the specified version
  const [activated] = await db
    .update(aiPrompts)
    .set({ isActive: true })
    .where(and(eq(aiPrompts.key, key), eq(aiPrompts.version, version)))
    .returning();

  if (!activated) {
    throw new Error('Failed to activate prompt version');
  }

  return activated;
}

/**
 * Get all versions of a prompt key.
 *
 * @param key - Prompt key
 * @returns Array of all versions, ordered by version number
 */
export async function getPromptVersions(key: string): Promise<AiPrompt[]> {
  const versions = await db
    .select()
    .from(aiPrompts)
    .where(eq(aiPrompts.key, key))
    .orderBy(aiPrompts.version);

  return versions;
}

/**
 * Get all active prompt keys.
 *
 * @returns Array of keys with active versions
 */
export async function getActivePromptKeys(): Promise<string[]> {
  const activePrompts = await db
    .select({ key: aiPrompts.key })
    .from(aiPrompts)
    .where(eq(aiPrompts.isActive, true));

  return activePrompts.map((p) => p.key);
}
