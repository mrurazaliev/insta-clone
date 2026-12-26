import { UserRoundPlus } from 'lucide-react';
import { useT } from '@/shared/lib/i18n/use-t';

// The right column while the requests are open and none of them is chosen.
export function AboutRequests() {
  const t = useT();

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <span className="mb-2 flex size-24 items-center justify-center rounded-full border-2 border-foreground">
        <UserRoundPlus aria-hidden className="size-11" />
      </span>
      <h2 className="text-xl font-semibold">{t('chat.requestsTitle')}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{t('chat.aboutRequests')}</p>
    </div>
  );
}
