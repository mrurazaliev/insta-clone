'use client';

import { usePathname } from 'next/navigation';
import { baseApi } from '@/shared/api/base-api';
import { useT } from '@/shared/lib/i18n/use-t';
import { useOnline } from '@/shared/lib/use-online';
import { useAppDispatch } from '@/shared/store/hooks';
import { Button } from '@/shared/ui/button';

export function OfflineBanner() {
  const t = useT();
  const online = useOnline();
  const dispatch = useAppDispatch();
  // the login and registration screens have nothing to load again
  const form = ['/login', '/register'].includes(usePathname());

  if (online) return null;

  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-14 z-20 mx-auto flex min-h-12 w-fit items-center gap-3 rounded-lg border bg-popover py-1 pr-1 pl-4 text-sm text-popover-foreground shadow-md md:top-3"
    >
      <p>{t('error.offline')}</p>
      {/* the same signal as a returned connection: every request of the screen is repeated */}
      {!form && (
        <Button variant="ghost" onClick={() => dispatch(baseApi.internalActions.onOnline())}>
          {t('action.retry')}
        </Button>
      )}
    </div>
  );
}
