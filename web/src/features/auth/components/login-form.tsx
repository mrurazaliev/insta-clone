'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { TextField } from '@/shared/ui/text-field';
import { OtherScreen } from './other-screen';

export function LoginForm({ next }: { next?: string }) {
  const t = useT();

  return (
    <>
      {/* "post": sent before the scripts load, it must not put the password into the address */}
      <form method="post" noValidate className="flex flex-col gap-4">
        <TextField label={t('auth.loginField')} name="login" autoComplete="username" autoCapitalize="none" />
        <PasswordField label={t('auth.password')} name="password" autoComplete="current-password" />
        <Button type="submit">{t('auth.login')}</Button>
      </form>
      <OtherScreen question={t('auth.noAccount')} action={t('auth.signUp')} path="/register" next={next} />
    </>
  );
}
