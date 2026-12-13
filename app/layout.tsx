import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'E-Learning Dasar Listrik - SMK Nasional Berbah',
  description:
    'Platform pembelajaran Dasar-Dasar Teknik Ketenagalistrikan untuk kelas X SMK Nasional Berbah.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body className="antialiased">{children}</body>
    </html>
  );
}
