/*
 * Unit tests for prompt registry (`ADR-0005`): U-405.
 *
 * These tests verify the prompt registry implements versioning correctly:
 * - U-405: `key@N` vs `key` resolution, activation rule, version immutability
 * - `key` → the single active version
 * - retired version never resolved by a new call
 * - editing creates a new version with `change_note` and keeps the old readable
 *
 * @see docs/10-tasks/milestones/M04/TASK-BREAKDOWN.md §1
 * @see docs/11-quality/AI-QUALITY-TEST.md §2
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getPrompt, registerPrompt, activatePrompt, getPromptVersions, getActivePromptKeys } from '@/platform/ai/prompt-registry';
import { db } from '@/platform/db/client';
import { aiPrompts } from '@/platform/db/schema';
import { eq, and } from 'drizzle-orm';

describe('Prompt Registry', () => {
  const testKey = 'test-prompt';
  const testTemplate = 'Test prompt template';

  beforeEach(async () => {
    // Clean up any existing test prompts
    await db.delete(aiPrompts).where(eq(aiPrompts.key, testKey));
  });

  afterEach(async () => {
    // Clean up after each test
    await db.delete(aiPrompts).where(eq(aiPrompts.key, testKey));
  });

  describe('U-405: key@N vs key resolution', () => {
    it('should resolve key to the single active version', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Activate version 1
      await activatePrompt(testKey, 1);

      // Resolve by key (should return active version)
      const prompt = await getPrompt(testKey);
      expect(prompt).toBeDefined();
      expect(prompt?.version).toBe(1);
      expect(prompt?.isActive).toBe(true);
    });

    it('should resolve key@N to specific version', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2
      await registerPrompt(testKey, 2, testTemplate + ' updated', 'updated version');

      // Resolve by key@2 (should return version 2)
      const prompt = await getPrompt(`${testKey}@2`);
      expect(prompt).toBeDefined();
      expect(prompt?.version).toBe(2);
      expect(prompt?.isActive).toBe(false); // Version 2 is not active by default
    });

    it('should return null for non-existent key', async () => {
      const prompt = await getPrompt('non-existent-key');
      expect(prompt).toBeNull();
    });

    it('should return null for non-existent version', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Try to resolve version 2
      const prompt = await getPrompt(`${testKey}@2`);
      expect(prompt).toBeNull();
    });
  });

  describe('U-405: activation rule', () => {
    it('should allow only one active version per key', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2
      await registerPrompt(testKey, 2, testTemplate + ' updated', 'updated version');

      // Activate version 2
      await activatePrompt(testKey, 2);

      // Resolve by key (should return version 2, not version 1)
      const prompt = await getPrompt(testKey);
      expect(prompt).toBeDefined();
      expect(prompt?.version).toBe(2);
      expect(prompt?.isActive).toBe(true);

      // Version 1 should still exist but be inactive
      const version1 = await getPrompt(`${testKey}@1`);
      expect(version1).toBeDefined();
      expect(version1?.isActive).toBe(false);
    });

    it('should throw error when trying to activate non-existent version', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Try to activate version 2 (doesn't exist)
      await expect(activatePrompt(testKey, 2)).rejects.toThrow('Prompt version 2 for key "test-prompt" not found.');
    });

    it('should throw error when trying to activate version 1 while version 1 is active', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Activate version 1
      await activatePrompt(testKey, 1);

      // Try to register version 2 while version 1 is still active
      await expect(
        registerPrompt(testKey, 2, testTemplate + ' updated', 'updated version')
      ).rejects.toThrow('version 1 is still active');
    });
  });

  describe('U-405: version immutability', () => {
    it('should keep old version readable when new version is created', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2
      await registerPrompt(testKey, 2, testTemplate + ' updated', 'updated version');

      // Version 1 should still exist and be readable
      const version1 = await getPrompt(`${testKey}@1`);
      expect(version1).toBeDefined();
      expect(version1?.version).toBe(1);
      expect(version1?.template).toBe(testTemplate);
    });

    it('should create consecutive version numbers', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2
      await registerPrompt(testKey, 2, testTemplate + ' updated', 'updated version');

      // Register version 3
      await registerPrompt(testKey, 3, testTemplate + ' updated again', 'updated again');

      // Check all versions exist
      const versions = await getPromptVersions(testKey);
      expect(versions).toHaveLength(3);
      expect(versions[0].version).toBe(1);
      expect(versions[1].version).toBe(2);
      expect(versions[2].version).toBe(3);
    });
  });

  describe('U-405: change_note', () => {
    it('should store change_note on new version', async () => {
      const changeNote = 'Added new feature';

      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2 with change_note
      await registerPrompt(testKey, 2, testTemplate + ' updated', changeNote);

      // Verify change_note is stored
      const version2 = await getPrompt(`${testKey}@2`);
      expect(version2).toBeDefined();
      expect(version2?.changeNote).toBe(changeNote);
    });

    it('should use default change_note when not provided', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2 without change_note
      await registerPrompt(testKey, 2, testTemplate + ' updated');

      // Verify default change_note is used
      const version2 = await getPrompt(`${testKey}@2`);
      expect(version2).toBeDefined();
      expect(version2?.changeNote).toBe('No change note provided');
    });
  });

  describe('getPromptVersions', () => {
    it('should return all versions for a key', async () => {
      // Register version 1
      await registerPrompt(testKey, 1, testTemplate, 'initial version');

      // Register version 2
      await registerPrompt(testKey, 2, testTemplate + ' updated', 'updated version');

      // Register version 3
      await registerPrompt(testKey, 3, testTemplate + ' updated again', 'updated again');

      // Get all versions
      const versions = await getPromptVersions(testKey);

      // Should return all 3 versions
      expect(versions).toHaveLength(3);
      expect(versions[0].version).toBe(1);
      expect(versions[1].version).toBe(2);
      expect(versions[2].version).toBe(3);
    });

    it('should return empty array for non-existent key', async () => {
      const versions = await getPromptVersions('non-existent-key');
      expect(versions).toEqual([]);
    });

    it('should return versions ordered by version number', async () => {
      // Register versions in non-sequential order
      await registerPrompt(testKey, 3, testTemplate + ' v3', 'v3');
      await registerPrompt(testKey, 1, testTemplate + ' v1', 'v1');
      await registerPrompt(testKey, 2, testTemplate + ' v2', 'v2');

      const versions = await getPromptVersions(testKey);

      // Should be ordered by version number
      expect(versions[0].version).toBe(1);
      expect(versions[1].version).toBe(2);
      expect(versions[2].version).toBe(3);
    });
  });

  describe('getActivePromptKeys', () => {
    it('should return keys with active versions', async () => {
      // Register version 1 for key1
      await registerPrompt('key1', 1, testTemplate, 'initial version');
      await activatePrompt('key1', 1);

      // Register version 2 for key2 (not active)
      await registerPrompt('key2', 2, testTemplate + ' updated', 'updated version');

      // Get active prompt keys
      const activeKeys = await getActivePromptKeys();

      // Should return only key1
      expect(activeKeys).toContain('key1');
      expect(activeKeys).not.toContain('key2');
    });

    it('should return empty array when no prompts are active', async () => {
      const activeKeys = await getActivePromptKeys();
      expect(activeKeys).toEqual([]);
    });

    it('should return multiple active keys', async () => {
      // Register and activate version 1 for key1
      await registerPrompt('key1', 1, testTemplate, 'initial version');
      await activatePrompt('key1', 1);

      // Register and activate version 1 for key2
      await registerPrompt('key2', 1, testTemplate + ' updated', 'initial version');
      await activatePrompt('key2', 1);

      // Get active prompt keys
      const activeKeys = await getActivePromptKeys();

      // Should return both keys
      expect(activeKeys).toContain('key1');
      expect(activeKeys).toContain('key2');
      expect(activeKeys).toHaveLength(2);
    });
  });
});
