// C01-05 unit coverage. `M01 TEST-PLAN` section 1.1 closes its unit rows at U-101..U-106, so this
// file is supplementary in the way `tests/unit/identity/credential-schema.test.ts` is: what follows
// is the transport boundary of OP-ADMIN-01..03 (`API-SPEC.md` section 10) and the administration
// floor of `AUTH-RBAC.md` section 1 - every refusal that must happen before any database work, with
// the Indonesian sentence it carries (`API-ERROR-HANDLING.md` section 5).
//
// `modules/admin/schema.ts` imports nothing but Zod and carries no `server-only` marker, so this
// file needs no environment and no database. The service's own rules - the last active
// administrator, the session revocation, the role floor per target - are integration territory and
// live in `tests/integration/admin-lifecycle.test.ts`.

import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  ADMIN_SECRET_MIN_LENGTH,
  EMAIL_MAX_LENGTH,
  RESET_SECRET_MAX_LENGTH,
  RESET_SECRET_MIN_LENGTH,
  STAFF_NAME_MAX_LENGTH,
  STAFF_SECRET_MAX_LENGTH,
  STAFF_SECRET_MIN_LENGTH,
  adminFields,
  adminSecretFloorProblem,
  createStaffSchema,
  resetCredentialSchema,
  setUserStatusSchema,
} from '@/modules/admin/schema';

/** A creation request that is valid except for the field under test. */
function creation(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Guru Baru',
    email: 'guru.baru@example.test',
    role: 'teacher',
    initial_secret: 'rahasia1',
    ...overrides,
  };
}

describe('OP-ADMIN-01: the fields of an account creation', () => {
  it('accepts a teacher and an administrator, and trims the name and lowercases the email', () => {
    expect(createStaffSchema.parse(creation())).toEqual({
      name: 'Guru Baru',
      email: 'guru.baru@example.test',
      role: 'teacher',
      initial_secret: 'rahasia1',
    });
    expect(createStaffSchema.parse(creation({ role: 'admin' })).role).toBe('admin');
    expect(createStaffSchema.parse(creation({ name: '  Guru Baru  ' })).name).toBe('Guru Baru');
    expect(createStaffSchema.parse(creation({ email: '  GURU@Example.Test ' })).email).toBe(
      'guru@example.test',
    );
  });

  it('refuses a name outside one to eighty characters', () => {
    expect(createStaffSchema.safeParse(creation({ name: '   ' })).success).toBe(false);
    expect(
      createStaffSchema.safeParse(creation({ name: 'a'.repeat(STAFF_NAME_MAX_LENGTH) })).success,
    ).toBe(true);
    expect(
      createStaffSchema.safeParse(creation({ name: 'a'.repeat(STAFF_NAME_MAX_LENGTH + 1) })).success,
    ).toBe(false);
  });

  it('refuses an address that is not an email, and one longer than the transport limit', () => {
    expect(createStaffSchema.safeParse(creation({ email: 'guru@' })).success).toBe(false);
    expect(createStaffSchema.safeParse(creation({ email: '' })).success).toBe(false);
    const long = `${'a'.repeat(EMAIL_MAX_LENGTH)}@example.test`;
    expect(createStaffSchema.safeParse(creation({ email: long })).success).toBe(false);
  });

  it('refuses a role the operation does not produce', () => {
    // A student is created by the enrollment path, never by OP-ADMIN-01.
    expect(createStaffSchema.safeParse(creation({ role: 'student' })).success).toBe(false);
    expect(createStaffSchema.safeParse(creation({ role: 'Admin' })).success).toBe(false);
    expect(createStaffSchema.safeParse(creation({ role: 'owner' })).success).toBe(false);
  });

  it('refuses an initial secret below eight characters and above 128, and drops unknown keys', () => {
    const at = (length: number) => 'a'.repeat(length);
    expect(
      createStaffSchema.safeParse(creation({ initial_secret: at(STAFF_SECRET_MIN_LENGTH - 1) }))
        .success,
    ).toBe(false);
    expect(
      createStaffSchema.safeParse(creation({ initial_secret: at(STAFF_SECRET_MIN_LENGTH) })).success,
    ).toBe(true);
    expect(
      createStaffSchema.safeParse(creation({ initial_secret: at(STAFF_SECRET_MAX_LENGTH) })).success,
    ).toBe(true);
    expect(
      createStaffSchema.safeParse(creation({ initial_secret: at(STAFF_SECRET_MAX_LENGTH + 1) }))
        .success,
    ).toBe(false);
    expect(
      Object.keys(
        createStaffSchema.parse(creation({ must_change_credential: false, status: 'inactive' })),
      ).sort(),
    ).toEqual(['email', 'initial_secret', 'name', 'role']);
  });

  it('refuses a body that leaves a field out, naming each one in Indonesian', () => {
    expect(createStaffSchema.safeParse({}).success).toBe(false);
    const parsed = createStaffSchema.safeParse({ role: 'teacher' });
    expect(parsed.success).toBe(false);
    const fields = parsed.success ? {} : adminFields(parsed.error);
    expect(fields).toEqual({
      name: 'Nama wajib diisi.',
      email: 'Email wajib diisi.',
      initial_secret: 'Kata sandi awal wajib diisi.',
    });
  });
});

describe('OP-ADMIN-02 and OP-ADMIN-03: the target of a status change and a reset', () => {
  const userId = '6b30143d-d705-55e9-962b-60710ddb5ef2';

  it('accepts the two managed states and refuses any other', () => {
    expect(setUserStatusSchema.parse({ user_id: userId, status: 'active' })).toEqual({
      user_id: userId,
      status: 'active',
    });
    expect(setUserStatusSchema.safeParse({ user_id: userId, status: 'inactive' }).success).toBe(true);
    for (const status of ['suspended', 'deleted', 'ACTIVE', '']) {
      expect(setUserStatusSchema.safeParse({ user_id: userId, status }).success).toBe(false);
    }
  });

  it('refuses an identifier that is not a UUID, with the sentence a form shows', () => {
    const parsed = setUserStatusSchema.safeParse({ user_id: 'guru1', status: 'active' });
    expect(parsed.success).toBe(false);
    expect(parsed.success ? {} : adminFields(parsed.error)).toEqual({
      user_id: 'Pengguna tidak dikenali.',
    });
  });

  it('accepts a six digit student PIN as a new secret and refuses five', () => {
    expect(
      resetCredentialSchema.safeParse({ user_id: userId, new_secret: '1'.repeat(RESET_SECRET_MIN_LENGTH) })
        .success,
    ).toBe(true);
    expect(
      resetCredentialSchema.safeParse({ user_id: userId, new_secret: '1'.repeat(RESET_SECRET_MIN_LENGTH - 1) })
        .success,
    ).toBe(false);
    expect(
      resetCredentialSchema.safeParse({ user_id: userId, new_secret: 'a'.repeat(RESET_SECRET_MAX_LENGTH) })
        .success,
    ).toBe(true);
    expect(
      resetCredentialSchema.safeParse({
        user_id: userId,
        new_secret: 'a'.repeat(RESET_SECRET_MAX_LENGTH + 1),
      }).success,
    ).toBe(false);
  });
});

describe('the administrator creation floor (`AUTH-RBAC.md` section 1)', () => {
  it('refuses eleven characters and accepts twelve, with the sentence the form shows', () => {
    expect(adminSecretFloorProblem('a'.repeat(ADMIN_SECRET_MIN_LENGTH - 1))).toBe(
      `Kata sandi administrator minimal ${ADMIN_SECRET_MIN_LENGTH} karakter.`,
    );
    expect(adminSecretFloorProblem('a'.repeat(ADMIN_SECRET_MIN_LENGTH))).toBeUndefined();
    expect(adminSecretFloorProblem('rahasia-administrator')).toBeUndefined();
  });

  it('sits above the boundary floor an administrator creation also has to clear', () => {
    // A secret of exactly the transport minimum passes OP-ADMIN-01's schema and still fails here:
    // that is the whole reason the floor is a separate policy and not a fifth field bound.
    const boundaryMinimum = 'a'.repeat(STAFF_SECRET_MIN_LENGTH);
    expect(createStaffSchema.safeParse(creation({ initial_secret: boundaryMinimum })).success).toBe(
      true,
    );
    expect(adminSecretFloorProblem(boundaryMinimum)).toBeDefined();
    expect(ADMIN_SECRET_MIN_LENGTH).toBeGreaterThan(STAFF_SECRET_MIN_LENGTH);
  });
});

describe('adminFields', () => {
  it('maps one Indonesian sentence per field, first issue wins, in declaration order', () => {
    const parsed = createStaffSchema.safeParse({ name: '', email: 'guru@', role: 'teacher' });
    expect(parsed.success).toBe(false);
    const fields = parsed.success ? {} : adminFields(parsed.error);
    expect(Object.keys(fields)).toEqual(['name', 'email', 'initial_secret']);
    expect(fields.name).toBe('Nama wajib diisi.');
    expect(fields.email).toBe('Masukkan alamat email yang valid.');
    expect(fields.initial_secret).toBe('Kata sandi awal wajib diisi.');
  });

  it('ignores a path that does not start with a request field name', () => {
    // A nested issue reaches a mapper like this one only by mistake: its first path element is an
    // index, not a field name, and binding it to a form input would be wrong.
    const rows = z.array(z.string('Wajib diisi.'));
    const parsed = rows.safeParse([1]);
    expect(parsed.success).toBe(false);
    expect(parsed.success ? {} : adminFields(parsed.error)).toEqual({});
  });
});
