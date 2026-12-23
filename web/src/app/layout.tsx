import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { parseLocale } from '@/shared/lib/cookies';
import { parseTheme } from '@/shared/lib/theme';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Insta Clone',
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const store = await cookies();
  const locale = parseLocale(store.get('locale')?.value);
  const theme = parseTheme(store.get('theme')?.value);

  return (
    <html lang={locale} data-theme={theme}>
      <body>
        <Providers preferences={{ locale, theme }}>{children}</Providers>
      </body>
    </html>
  );
}
