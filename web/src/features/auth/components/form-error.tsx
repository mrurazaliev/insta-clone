'use client';

import { errorData } from '@/shared/api/api-error';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';

// Why the form was not accepted, above its button. Errors of single fields are shown under them.
export function FormError({ error }: { error: unknown }) {
  const t = useT();
  if (!error) return null;

  const { code, minutes } = errorData(error);
  // shown under the fields
  if (code === 'taken') return null;

  let text = t('error.send');
  if (code === 'wrong_credentials') text = t('error.wrongCredentials');
  if (code === 'too_many_attempts') text = t('error.tooManyAttempts').replace('{minutes}', String(minutes));
  if (code === 'too_many_requests') text = t('error.tooManyRequests');
  // no answer we know: it can be sent again
  const unsent = text === t('error.send');

  return (
    <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm text-danger">
      <p>{text}</p>
      {/* submits the form again, with what is in the fields now */}
      {unsent && (
        <Button type="submit" variant="ghost" className="text-foreground">
          {t('action.retry')}
        </Button>
      )}
    </div>
  );
}
