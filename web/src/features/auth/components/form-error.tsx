'use client';

import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';

// Why the form was not accepted, above its button. Errors of single fields are shown under them.
export function FormError({ error }: { error: unknown }) {
  const t = useT();
  if (!error) return null;

  const { code, minutes } = errorData(error);
  let text;
  if (code === 'wrong_credentials') text = t('error.wrongCredentials');
  if (code === 'too_many_attempts') text = t('error.tooManyAttempts').replace('{minutes}', String(minutes));
  if (!text) return null;

  return (
    <p role="alert" className="text-center text-sm text-danger">
      {text}
    </p>
  );
}
