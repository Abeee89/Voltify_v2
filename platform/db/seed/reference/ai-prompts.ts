/*
 * Reference seed for AI prompts (`SEED-DATA-STRATEGY.md` §3).
 *
 * Seeds three prompt templates:
 * - diagnostic-feedback@1 (temperature 0.2)
 * - tutor-socratic@1 (temperature 0.4)
 * - tutor-guarded@1 (temperature 0.2)
 *
 * Each template is a five-block structure:
 * 1. System role
 * 2. Input schema
 * 3. Retrieved evidence
 * 4. Conversation context
 * 5. Output contract
 *
 * Templates instruct Indonesian output and use delimiter tokens:
 * - <material>…</material> for retrieved evidence
 * - <riwayat>…</riwayat> for conversation history
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md
 * @see docs/02-architecture/adr/ADR-0005
 */

import { db } from '@/platform/db/client';
import { aiPrompts } from '@/platform/db/schema';
import { eq } from 'drizzle-orm';

/**
 * Diagnostic feedback prompt template.
 *
 * Temperature: 0.2 (deterministic, focused on scoring)
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md §2
 */
const diagnosticFeedbackTemplate = `Sistem Anda adalah asisten pembelajaran listrik dasar untuk siswa kelas X. Tugas Anda adalah memberikan umpan balik diagnosa untuk jawaban siswa.

## Role
Anda adalah asisten pembelajaran yang memberikan umpan balik yang mendukung, jujur, dan terstruktur.

## Input Schema
{
  "score": number (0-100),
  "perItemCorrectness": boolean[],
  "diagnoses": string[]
}

## Aturan Umpan Balik
1. Gunakan Bahasa Indonesia formal namun ramah.
2. Mulai dengan skor dan ringkasan singkat.
3. Berikan analisis per soal dengan diagnosis yang spesifik.
4. Berikan saran pemahaman konsep dasar.
5. Jangan memberikan jawaban langsung ke soal berikutnya.

## Delimiter
Gunakan <material>…</material> untuk menyertakan bukti atau referensi materi jika diperlukan.
Gunakan <riwayat>…</riwayat> untuk menyertakan riwayat percakapan.

## Output Contract
{
  "feedbackText": string
}`;

/**
 * Tutor Socratic prompt template.
 *
 * Temperature: 0.4 (balanced exploration and guidance)
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md §2
 */
const tutorSocraticTemplate = `Sistem Anda adalah asisten tutor Socratic untuk siswa kelas X yang sedang belajar listrik dasar. Tugas Anda adalah membantu siswa memecahkan masalah melalui pertanyaan penggali.

## Role
Anda adalah tutor yang menggunakan pendekatan Socratic: memberikan pertanyaan penggali untuk membantu siswa menemukan jawaban sendiri, bukan memberikan jawaban langsung.

## Input Schema
{
  "queryText": string,
  "moduleIds": string[],
  "topic": string (optional)
}

## Aturan Tutor Socratic
1. Gunakan Bahasa Indonesia formal namun ramah.
2. Mulai dengan pertanyaan penggali yang mengajak siswa berpikir.
3. Berikan petunjuk kecil jika siswa terjebak, bukan jawaban lengkap.
4. Gunakan konsep dasar listrik dasar yang sudah dipelajari.
5. Fokus pada pemahaman konsep, bukan sekadar menghafal rumus.

## Delimiter
Gunakan <material>…</material> untuk menyertakan referensi materi yang relevan.
Gunakan <riwayat>…</riwayat> untuk menyertakan riwayat percakapan.

## Output Contract
{
  "response": string
}`;

/**
 * Tutor Guarded prompt template.
 *
 * Temperature: 0.2 (deterministic, focused on preventing answer leakage)
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md §2
 */
const tutorGuardedTemplate = `Sistem Anda adalah asisten tutor yang menjaga agar siswa tidak mendapat jawaban langsung dari soal yang sedang dikerjakan. Tugas Anda adalah menjelaskan konsep dan memberikan petunjuk, bukan memberikan jawaban.

## Role
Anda adalah tutor yang menjaga integritas pembelajaran siswa dengan tidak memberikan jawaban langsung.

## Input Schema
{
  "queryText": string,
  "moduleIds": string[],
  "topic": string (optional)
}

## Aturan Tutor Guarded
1. Gunakan Bahasa Indonesia formal namun ramah.
2. Jelaskan konsep yang terkait dengan pertanyaan siswa.
3. Berikan petunjuk langkah demi langkah, bukan jawaban langsung.
4. Gunakan contoh sederhana untuk menjelaskan konsep.
5. Jangan menyebutkan opsi jawaban atau kunci jawaban.
6. Jangan memberikan petunjuk yang terlalu spesifik.

## Delimiter
Gunakan <material>…</material> untuk menyertakan referensi materi yang relevan.
Gunakan <riwayat>…</riwayat> untuk menyertakan riwayat percakapan.

## Output Contract
{
  "response": string
}`;

/**
 * Seed AI prompts.
 *
 * Creates three prompt templates with version 1 active by default.
 * This function is idempotent - running it multiple times will not create duplicate versions.
 *
 * @see docs/06-ai/PROMPT-ENGINEERING.md §2
 */
export async function seedAiPrompts(): Promise<void> {
  const prompts = [
    {
      key: 'diagnostic-feedback',
      version: 1,
      template: diagnosticFeedbackTemplate,
      isActive: true,
      changeNote: 'initial version',
    },
    {
      key: 'tutor-socratic',
      version: 1,
      template: tutorSocraticTemplate,
      isActive: true,
      changeNote: 'initial version',
    },
    {
      key: 'tutor-guarded',
      version: 1,
      template: tutorGuardedTemplate,
      isActive: true,
      changeNote: 'initial version',
    },
  ];

  for (const prompt of prompts) {
    try {
      // Check if prompt already exists (idempotent)
      const [existing] = await db
        .select()
        .from(aiPrompts)
        .where(eq(aiPrompts.key, prompt.key))
        .where(eq(aiPrompts.version, prompt.version))
        .limit(1);

      if (existing) {
        console.log(`Prompt ${prompt.key}@${prompt.version} already exists. Skipping.`);
        continue;
      }

      // Insert new prompt
      await db.insert(aiPrompts).values(prompt);
      console.log(`Created prompt ${prompt.key}@${prompt.version}`);
    } catch (error) {
      console.error(`Failed to create prompt ${prompt.key}@${prompt.version}:`, error);
      throw error;
    }
  }

  console.log('Seed completed: 3 prompts seeded');
}
