import { useEffect } from 'react';
import { useGetVisitorQuery } from '@/shared/api/account-api';
import { openPage } from '@/shared/lib/open-page';
import { useWaking } from '@/shared/lib/use-waking';

// Login and registration ask the server at once, so that it wakes up while the form is being filled in.
// A person who turns out to be logged in gets Home, unless the page is `open` to them too.
// Returns true while the server is waking up.
export function useWakeServer(sending: boolean, { open = false } = {}) {
  const { isSuccess, isFetching } = useGetVisitorQuery();
  // a form that is being sent opens the wanted section itself
  const goHome = isSuccess && !sending && !open;

  useEffect(() => {
    if (goHome) openPage('/');
  }, [goHome]);

  return useWaking(isFetching || sending);
}
