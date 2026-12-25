import type { Metadata } from 'next';
import { cookies, headers } from 'next/headers';
import { parseLocale } from '@/shared/lib/cookies';
import { parseTheme } from '@/shared/lib/theme';
import { Splash } from '@/shared/layout/splash';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Insta Clone',
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const store = await cookies();
  // the account's choice from proxy.ts, otherwise the last choice of this browser
  const account = JSON.parse((await headers()).get('x-preferences') ?? '{}');
  const locale = parseLocale(account.locale ?? store.get('locale')?.value);
  const theme = parseTheme(account.theme ?? store.get('theme')?.value);

  return (
    <html lang={locale} data-theme={theme}>
      <body>
        <Providers preferences={{ locale, theme }}>
          <Splash />
          {children}
        </Providers>
      </body>
    </html>
  );
}
