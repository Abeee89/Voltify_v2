/*
 * Fixtures for the `tests/integration/analytics` suites (M08 C08-01, I-801..I-804, I-812,
 * I-814, I-815).
 *
 * Parent tables (`users`, `subjects`, `classes`, `learning_modules`) are created here because
 * analytics never writes a foreign table. Every identifier carries the run token so a rerun on the
 * same Neon branch never collides. The suites self-skip when `DATABASE_URL`/`AUTH_SECRET` are
 * absent (KI-2).
 */

import { eq } from 'drizzle-orm';
import {
  academicYears,
  classEnrollments,
  classes,
  learningModules,
  learningEvents,
  studentProgress,
  subjects,
  users,
} from '@/platform/db/schema';
import type { Db } from '@/platform/db/client';
import type { Actor } from '@/modules/identity';

export interface AnalyticsFixture {
  readonly teacherId: string;
  readonly studentId: string;
  readonly otherStudentId: string;
  readonly subjectId: string;
  readonly yearId: string;
  readonly classId: string;
  readonly moduleId: string;
  readonly otherModuleId: string;
  readonly actors: {
    readonly student: Actor;
    readonly otherStudent: Actor;
    readonly teacher: Actor;
  };
}

/** Creates one teacher, two students, a class with only `student` enrolled, and two modules. */
export async function seedAnalyticsFixture(db: Db, run: string): Promise<AnalyticsFixture> {
  const userRows = await db
    .insert(users)
    .values([
      { name: `Guru M08 ${run}`, email: `guru-m08-${run}@example.test`, role: 'teacher' },
      { name: `Siswa M08 ${run}`, username_nisn: `N8${run}`.slice(0, 20), role: 'student' },
      { name: `Siswa lain M08 ${run}`, username_nisn: `O8${run}`.slice(0, 20), role: 'student' },
    ])
    .returning({ id: users.id });
  const [teacherId, studentId, otherStudentId] = userRows.map((row) => row.id) as [
    string,
    string,
    string,
  ];

  const [subject] = await db
    .insert(subjects)
    .values({ code: `M08${run}`.toUpperCase().slice(0, 20), name: `Dasar Listrik ${run}` })
    .returning({ id: subjects.id });
  const subjectId = subject?.id ?? '';

  const [year] = await db
    .insert(academicYears)
    .values({
      name: `TA M08 ${run}`,
      starts_on: new Date('2026-07-01'),
      ends_on: new Date('2027-06-30'),
    })
    .returning({ id: academicYears.id });
  const yearId = year?.id ?? '';

  const [klass] = await db
    .insert(classes)
    .values({
      name: `X M08 ${run}`,
      subject_id: subjectId,
      academic_year_id: yearId,
      teacher_id: teacherId,
    })
    .returning({ id: classes.id });
  const classId = klass?.id ?? '';

  await db.insert(classEnrollments).values({ class_id: classId, student_id: studentId });

  const moduleRows = await db
    .insert(learningModules)
    .values([
      {
        subject_id: subjectId,
        title: `Hukum Ohm ${run}`,
        summary: 'Hubungan tegangan, arus dan hambatan.',
        order_index: 1,
        status: 'published' as const,
        published_at: new Date('2026-12-01T00:00:00.000Z'),
        author_id: teacherId,
      },
      {
        subject_id: subjectId,
        title: `Rangkaian Seri ${run}`,
        summary: 'Rangkaian seri dan paralel.',
        order_index: 2,
        status: 'published' as const,
        published_at: new Date('2026-12-01T00:00:00.000Z'),
        author_id: teacherId,
      },
    ])
    .returning({ id: learningModules.id });
  const [moduleId, otherModuleId] = moduleRows.map((row) => row.id) as [string, string];

  return {
    teacherId,
    studentId,
    otherStudentId,
    subjectId,
    yearId,
    classId,
    moduleId,
    otherModuleId,
    actors: {
      student: { userId: studentId, role: 'student', status: 'active' },
      otherStudent: { userId: otherStudentId, role: 'student', status: 'active' },
      teacher: { userId: teacherId, role: 'teacher', status: 'active' },
    },
  };
}

/** Removes every row the fixture created, in foreign-key order. */
export async function cleanupAnalyticsFixture(db: Db, fixture: AnalyticsFixture): Promise<void> {
  await db
    .delete(learningEvents)
    .where(eq(learningEvents.student_id, fixture.studentId));
  await db
    .delete(learningEvents)
    .where(eq(learningEvents.student_id, fixture.otherStudentId));
  await db
    .delete(studentProgress)
    .where(eq(studentProgress.student_id, fixture.studentId));
  await db
    .delete(studentProgress)
    .where(eq(studentProgress.student_id, fixture.otherStudentId));
  await db.delete(classEnrollments).where(eq(classEnrollments.class_id, fixture.classId));
  await db.delete(classes).where(eq(classes.id, fixture.classId));
  await db.delete(learningModules).where(eq(learningModules.subject_id, fixture.subjectId));
  await db.delete(academicYears).where(eq(academicYears.id, fixture.yearId));
  await db.delete(subjects).where(eq(subjects.id, fixture.subjectId));
  await db.delete(users).where(eq(users.id, fixture.teacherId));
  await db.delete(users).where(eq(users.id, fixture.studentId));
  await db.delete(users).where(eq(users.id, fixture.otherStudentId));
}
