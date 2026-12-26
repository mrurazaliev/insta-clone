import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import type { CallView } from './use-call';

// Why the call was not started, not answered or has ended.
export function CallProblem({ view: { text, error } }: { view: CallView }) {
  const t = useT();
  if (error) return <ChangeError error={error} failed="call.failed" />;
  if (!text) return null;
  return (
    <p role="alert" className="text-center text-sm">
      {t(text)}
    </p>
  );
}
