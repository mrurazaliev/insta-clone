'use client';

import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { PasswordField } from '@/shared/ui/password-field';
import { TextField } from '@/shared/ui/text-field';
import { OtherScreen } from './other-screen';

export function RegisterForm({ next }: { next?: string }) {
  const t = useT();

  return (
    <>
      <form method="post" noValidate className="flex flex-col gap-4">
        <TextField label={t('auth.email')} name="email" type="email" autoComplete="email" />
        <TextField label={t('auth.username')} name="username" autoComplete="username" autoCapitalize="none" />
        <PasswordField label={t('auth.password')} name="password" autoComplete="new-password" />
        <Button type="submit">{t('auth.signUp')}</Button>
      </form>
      <OtherScreen question={t('auth.haveAccount')} action={t('auth.login')} path="/login" next={next} />
    </>
  );
}
