import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { parseLocale } from '@/shared/lib/cookies';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Insta Clone',
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const locale = parseLocale((await cookies()).get('locale')?.value);

  return (
    <html lang={locale}>
      <body>
        <Providers preferences={{ locale }}>{children}</Providers>
      </body>
    </html>
  );
}
