import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function SimulationNotFound() {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-h1 text-text">Simulasi tidak ditemukan</h1>
      <Card variant="flat" className="max-w-(--measure-max)">
        <CardContent className="flex flex-col gap-4">
          <p className="text-body text-text-muted">
            Simulasi ini tidak ada atau belum terdaftar pada katalog.
          </p>
          <div>
            <Button asChild variant="secondary">
              <Link href="/siswa/modul">Daftar modul</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}