import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { requirePageActor } from '@/app/(public)/_lib/visitor';
import { CpMappingForm } from '@/components/admin/cp-mapping-form';
import { CpMappingRow, VALIDATION_MARKER } from '@/components/admin/cp-mapping-row';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { listCpMappings, type CpMappingSubject } from '@/modules/admin';
import { saveCpMappingAction } from './actions';

export const metadata: Metadata = { title: 'Kurikulum - E-Learning Dasar Listrik' };

/**
 * The administrative curriculum page (`RD-ADMIN-01`, `SITEMAP.md` section 3, `FR-ADMIN-003`).
 *
 * It answers the one job `USER-FLOW.md` gives it - marking a CP row validated once the school
 * supplies the official reference - and, around that job, the list of what the curriculum currently
 * says: every subject with its CP rows, each provisional row carrying the `BLK-001` marker as text.
 *
 * The form is revealed by the URL rather than by client state - `?cp=<id>` edits a row,
 * `?subject=<id>` starts a new one - so the page stays a server component, the state survives a
 * reload, and at most one form exists at a time, which is what lets its field ids double as the
 * `ACCESSIBILITY.md` section 4 rule 3 anchors. The table is the same data as the cards below it:
 * `md` and up renders CMP-19, a phone renders CMP-69's card layout, and neither is a duplicate of
 * the other in the markup the reader gets.
 */
type SearchParams = {
  readonly cp?: string | string[];
  readonly subject?: string | string[];
};

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The row a `?cp=` identifier names, with the subject that owns it. */
function findRow(
  subjects: readonly CpMappingSubject[],
  rowId: string,
): { readonly subject: CpMappingSubject; readonly index: number } | undefined {
  for (const subject of subjects) {
    const index = subject.mappings.findIndex((mapping) => mapping.id === rowId);
    if (index !== -1) return { subject, index };
  }
  return undefined;
}

export default async function CurriculumPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePageActor('admin');
  const requestHeaders = await headers();
  const subjects = await listCpMappings(requestHeaders);
  const params = await searchParams;
  const cpId = firstValue(params.cp);
  const subjectId = firstValue(params.subject);

  const editing = cpId === undefined ? undefined : findRow(subjects, cpId);
  const adding = subjectId === undefined ? undefined : subjects.find((row) => row.subject_id === subjectId);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1 text-text">Kurikulum</h1>
        <p className="max-w-(--measure-max) text-body text-text-muted">
          Capaian pembelajaran tiap mata pelajaran. Baris berstatus Sementara memuat penanda{' '}
          <span className="font-semibold">{VALIDATION_MARKER}</span> sampai sekolah mengesahkan
          rujukan resminya.
        </p>
      </header>

      {editing !== undefined && (
        <Card variant="raised" className="max-w-(--measure-max)">
          <CardContent>
            <CpMappingForm
              action={saveCpMappingAction}
              subjectId={editing.subject.subject_id}
              subjectName={editing.subject.subject_name}
              mapping={editing.subject.mappings[editing.index]}
              cancelHref="/admin/kurikulum"
            />
          </CardContent>
        </Card>
      )}

      {editing === undefined && adding !== undefined && (
        <Card variant="raised" className="max-w-(--measure-max)">
          <CardContent>
            <CpMappingForm
              action={saveCpMappingAction}
              subjectId={adding.subject_id}
              subjectName={adding.subject_name}
              cancelHref="/admin/kurikulum"
            />
          </CardContent>
        </Card>
      )}

      {subjects.length === 0 ? (
        <Card variant="flat" className="max-w-(--measure-max)">
          <CardHeader>
            <h2 className="text-h2 text-text">Belum ada mata pelajaran</h2>
          </CardHeader>
          <CardContent>
            <p className="text-body text-text-muted">
              Capaian pembelajaran dicatat per mata pelajaran, dan belum ada mata pelajaran yang
              terdaftar di platform ini.
            </p>
          </CardContent>
        </Card>
      ) : (
        subjects.map((subject) => (
          <Card key={subject.subject_id} variant="flat">
            <CardHeader>
              <h2 className="text-h3 text-text">{subject.subject_name}</h2>
              <p className="text-small text-text-muted">
                Kode {subject.subject_code} · Fase {subject.subject_phase}
              </p>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-small text-text-muted">
                  {subject.mappings.length === 0
                    ? 'Belum ada CP.'
                    : `${subject.mappings.length} CP tercatat.`}
                </p>
                {adding?.subject_id === subject.subject_id ? (
                  <Link href="/admin/kurikulum" className="text-small text-primary underline">
                    Tutup formulir
                  </Link>
                ) : (
                  <Link
                    href={`/admin/kurikulum?subject=${subject.subject_id}`}
                    className="text-small text-primary underline"
                  >
                    Tambah CP
                  </Link>
                )}
              </div>

              {subject.mappings.length === 0 ? (
                <p className="text-body text-text-muted">
                  Belum ada CP untuk mata pelajaran ini. Tambahkan CP dari dokumen resmi sekolah.
                </p>
              ) : (
                <>
                  <div className="hidden md:block">
                    <Table>
                      <TableCaption>Daftar CP {subject.subject_name}</TableCaption>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Kode CP</TableHead>
                          <TableHead>Elemen</TableHead>
                          <TableHead>Rumusan</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Tindakan</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {subject.mappings.map((mapping) => (
                          <CpMappingRow
                            key={mapping.id}
                            mapping={mapping}
                            editHref={`/admin/kurikulum?cp=${mapping.id}`}
                          />
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <ul className="flex flex-col gap-3 md:hidden">
                    {subject.mappings.map((mapping) => (
                      <li key={mapping.id}>
                        <CpMappingRow
                          mapping={mapping}
                          editHref={`/admin/kurikulum?cp=${mapping.id}`}
                          layout="card"
                        />
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}