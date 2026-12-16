// Throwaway probe for the C01-05 verification runs. Deleted before the chapter report is written.
import { createHash } from 'node:crypto';
import { Pool } from '@neondatabase/serverless';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const command = process.argv[2];

const TABLES = [
  'users',
  'accounts',
  'sessions',
  'verifications',
  'login_attempts',
  'academic_years',
  'subjects',
  'classes',
  'class_codes',
  'class_enrollments',
];

/* Every identifier pattern the two integration suites mint, so a failed run can be swept up. */
const TEST_IDENTIFIERS = [
  "email like 'admin-a-%@example.test'",
  "email like 'admin-b-%@example.test'",
  "email like 'guru-%@example.test'",
  "email like 'guru-lain-%@example.test'",
  "email like 'guru-a-%@example.test'",
  "email like 'guru-b-%@example.test'",
  "email like 'baru-guru-%@example.test'",
  "email like 'guru-pendek-%@example.test'",
  "email like 'guru-dari-guru-%@example.test'",
  "email like 'baru-admin-%@example.test'",
  "email like 'siswa-admin-%@example.test'",
  "username_nisn like 'c04%'",
  "username_nisn like 'c05%'",
];

async function counts() {
  for (const table of TABLES) {
    const { rows } = await pool.query(`select count(*)::int as n from ${table}`);
    console.log(`${table}: ${rows[0].n}`);
  }
  const users = await pool.query(
    'select email, username_nisn, role, status from users order by role, email nulls last, username_nisn nulls last',
  );
  console.log('users', JSON.stringify(users.rows));
  const years = await pool.query('select name, is_active from academic_years');
  console.log('academic_years', JSON.stringify(years.rows));
  const classes = await pool.query('select name from classes');
  console.log('classes', JSON.stringify(classes.rows));
  const codes = await pool.query('select code, expires_at > now() as live from class_codes');
  console.log('class_codes', JSON.stringify(codes.rows));
  const subjects = await pool.query('select code, name from subjects');
  console.log('subjects', JSON.stringify(subjects.rows));
}

async function cleanTests() {
  const where = TEST_IDENTIFIERS.join(' or ');
  const { rows: doomed } = await pool.query(`select id, email, username_nisn from users where ${where}`);
  const ids = doomed.map((row) => row.id);
  console.log(`test users: ${ids.length}`);
  if (ids.length === 0) return;
  const classRows = await pool.query(
    "select id from classes where teacher_id = any($1::uuid[]) or name like 'KELAS %' or name like 'MULTI %'",
    [ids],
  );
  const classIds = classRows.rows.map((row) => row.id);
  console.log(`test classes: ${classIds.length}`);
  await pool.query('delete from class_enrollments where class_id = any($1::uuid[]) or student_id = any($2::uuid[])', [classIds, ids]);
  await pool.query('delete from class_codes where class_id = any($1::uuid[])', [classIds]);
  await pool.query('delete from classes where id = any($1::uuid[])', [classIds]);
  const hashes = [...doomed.map((row) => row.email), ...doomed.map((row) => row.username_nisn)]
    .filter((value) => typeof value === 'string' && value !== '')
    .map((value) => createHash('sha256').update(value.trim().toLowerCase()).digest('hex'));
  if (hashes.length > 0) {
    await pool.query('delete from login_attempts where identifier_hash = any($1::text[])', [hashes]);
  }
  await pool.query('delete from users where id = any($1::uuid[])', [ids]);
  await pool.query("delete from subjects where code like 'C04%' or code like 'C05%'");
  await pool.query("delete from academic_years where name like 'TA-active-%' or name like 'TA-inactive-%'");
  console.log('swept');
}

async function mintReset() {
  const identifier = process.argv[3];
  const token = process.argv[4];
  const digest = createHash('sha256').update(token, 'utf8').digest('hex');
  const { rows } = await pool.query(
    "insert into verifications (identifier, token_hash, expires_at) values ($1, $2, now() + interval '15 minutes') returning id",
    [identifier, digest],
  );
  console.log(`minted reset token row ${rows[0].id} for ${identifier}`);
}

if (command === 'counts') {
  await counts();
} else if (command === 'clean-tests') {
  await cleanTests();
} else if (command === 'mint-reset') {
  await mintReset();
} else if (command === 'clean-attempts') {
  const result = await pool.query('delete from login_attempts');
  console.log(`deleted ${result.rowCount} login_attempts row(s)`);
} else if (command === 'clean-admin') {
  const result = await pool.query('delete from users where email = $1 returning id', [
    'admin@example.test',
  ]);
  console.log(`deleted ${result.rowCount} user row(s)`);
} else {
  throw new Error(`unknown command ${command}`);
}

await pool.end();