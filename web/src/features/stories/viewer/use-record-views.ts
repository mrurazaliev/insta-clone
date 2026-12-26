import { useCallback, useEffect, useRef } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useAppDispatch } from '@/shared/store/hooks';
import { storiesApi } from '../api';

const pause = 5_000;
// the Story is not there any more, or it is one's own: asking again changes nothing
const refusals = ['not_found', 'forbidden'];

// Reports that a Story was seen. What was not saved is sent again while the viewer is open; nobody is told (010-AC72).
export function useRecordViews() {
  const dispatch = useAppDispatch();
  const isOpen = useRef(false);

  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  return useCallback(
    async (id: string) => {
      while (isOpen.current) {
        const { error } = await dispatch(storiesApi.endpoints.recordView.initiate(id, { track: false }));
        if (!error || refusals.includes(errorData(error).code ?? '')) return;
        await new Promise((resolve) => setTimeout(resolve, pause));
      }
    },
    [dispatch],
  );
}
