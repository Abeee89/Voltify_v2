import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col justify-center gap-8 px-4 py-10 md:px-6 xl:px-10">
      <Card>
        <CardHeader>
          <CardTitle>E-Learning Dasar Listrik</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="max-w-(--measure-max) text-body text-text-muted">
            Platform pembelajaran Dasar-Dasar Teknik Ketenagalistrikan untuk kelas X SMK Nasional
            Berbah. Materi, simulasi, dan asesmen tersedia setelah tahap fondasi selesai.
          </p>
        </CardContent>
      </Card>
      <div className="flex flex-wrap gap-4">
        <Button disabled>Masuk</Button>
        <Button variant="secondary" disabled>
          Gabung kelas
        </Button>
      </div>
    </main>
  );
}
