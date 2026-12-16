import Link from 'next/link';
import { version } from '@/package.json';

/**
 * The minimal shell of the public routes (`SITEMAP.md` section 1, `WIREFRAME-SPEC.md` section 2).
 *
 * It is a wordmark, one column of content on a muted band and the footer; it carries no navigation,
 * because a public visitor has nowhere to go yet and a signed-in one leaves these routes through
 * the redirect of RD-AUTH-01. The three landmarks of `ACCESSIBILITY.md` section 2 are here: `banner`
 * (the header), `main` and `contentinfo` (the footer), each exactly once.
 *
 * The footer names the product and its version, which is the single value `package.json` holds; the
 * layout is a server component, so the file is read at build time and never shipped to a browser.
 */
export default function PublicLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-(--page-max) flex-col gap-8 px-4 py-8 md:px-6 md:py-10 xl:px-10">
      <header className="flex items-center">
        <Link href="/" className="text-h3 text-text">
          E-Learning Dasar Listrik
        </Link>
      </header>
      <main className="flex flex-1 justify-center rounded-lg bg-surface-muted px-4 py-8 md:px-6 md:py-10">
        {children}
      </main>
      <footer className="text-small text-text-muted">
        E-Learning Dasar Listrik {version} - SMK Nasional Berbah
      </footer>
    </div>
  );
}
