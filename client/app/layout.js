import '@fontsource-variable/instrument-sans';
import '@fontsource-variable/bricolage-grotesque';
import './globals.css';
import { Providers } from './providers';

// The root layout: the <html> and <body> every page shares, and the <head> tags below (Next.js builds the
// <head> from `metadata` and `viewport`). No `title` here on purpose: each page sets its own with
// useDocumentTitle(), and a metadata title would be re-applied after every navigation, overwriting it.
export const metadata = {
  description: 'Book a slot, take an AI-led mock interview and get a scored feedback report.',
  icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0b171b',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
