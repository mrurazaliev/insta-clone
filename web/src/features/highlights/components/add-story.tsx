'use client';

import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { useAddHighlightStoryMutation } from '../api';
import { PickWait, StoryPick, usePickStories } from './story-pick';

export function AddStory({ id, taken, onClose }: { id: string; taken: string[]; onClose: () => void }) {
  const t = useT();
  const { stories, loading } = usePickStories(taken);
  const [add] = useAddHighlightStoryMutation();
  const { run, state } = useChange();
  const [story, setStory] = useState('');
  const [error, setError] = useState<unknown>();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const result = await run(() => add({ id, story }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <Dialog title={t('highlights.add')} locked={state !== 'idle'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <StoryPick stories={stories} picked={story ? [story] : []} multiple={false} onToggle={setStory} />
          <PickWait loading={loading} />
          <ChangeError error={error} failed="highlights.failed" />
        </div>
        <div className="flex justify-end gap-2 border-t p-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle' || !story}>
            {t('highlights.add')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
