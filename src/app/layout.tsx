import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ministry of Truth - AI Art Tournament',
  description: '8-Agent AI Art Tournament on Monad blockchain',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <div className="container">
            <Link href="/" className="nav-brand">
              Ministry of Truth
            </Link>
            <ul className="nav-links">
              <li>
                <Link href="/chamber">Chamber</Link>
              </li>
              <li>
                <Link href="/betting">Betting</Link>
              </li>
              <li>
                <Link href="/leaderboard">Gallery</Link>
              </li>
            </ul>
          </div>
        </nav>
        <main style={{ marginTop: '80px' }}>{children}</main>
        <footer
          style={{
            marginTop: '4rem',
            padding: '2rem 0',
            borderTop: '1px solid var(--border)',
          }}
        >
          <div className="container" style={{ textAlign: 'center' }}>
            <p style={{ opacity: 0.6, fontSize: '0.9rem' }}>
              Powered by{' '}
              <strong style={{ color: 'var(--accent)' }}>
                Ministry of Truth
              </strong>{' '}
              on Monad
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
