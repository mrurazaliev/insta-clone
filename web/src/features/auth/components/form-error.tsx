'use client';

import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';

const texts: Record<string, TextKey | undefined> = {
  wrong_credentials: 'error.wrongCredentials',
  too_many_attempts: 'error.tooManyAttempts',
  too_many_requests: 'error.tooManyRequests',
};

// Why the form was not accepted, above its button. Errors of single fields are shown under them.
export function FormError({ error }: { error: unknown }) {
  const t = useT();
  if (!error) return null;

  const { code, minutes } = errorData(error);
  // shown under the fields
  if (code === 'taken') return null;

  // without a text the server's answer is not known: the form can be sent again
  const known = code && texts[code];

  return (
    <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
      <p>{t(known || 'error.send').replace('{minutes}', String(minutes))}</p>
      {/* submits the form again, with what is in the fields now */}
      {!known && (
        <Button type="submit" variant="ghost" className="text-foreground">
          {t('action.retry')}
        </Button>
      )}
    </div>
  );
}
