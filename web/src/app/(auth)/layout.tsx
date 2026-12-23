import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { Wordmark } from '@/shared/ui/logo';
import { ThemeSwitcher } from '@/shared/ui/theme-switcher';

export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6 py-8">
      <h1 className="text-center">
        <Wordmark guest className="text-4xl" />
      </h1>
      {children}
      <div className="flex justify-center gap-1">
        <LanguageSwitcher />
        <ThemeSwitcher />
      </div>
    </main>
  );
}
