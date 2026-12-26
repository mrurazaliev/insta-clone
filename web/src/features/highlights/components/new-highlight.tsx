'use client';

import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { TextField } from '@/shared/ui/text-field';
import { useCreateHighlightMutation } from '../api';
import { PickWait, StoryPick, usePickStories } from './story-pick';

export function NewHighlight({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { stories, loading } = usePickStories();
  const [create] = useCreateHighlightMutation();
  const { run, state } = useChange();
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<unknown>();

  const toggle = (id: string) => setPicked((now) => (now.includes(id) ? now.filter((one) => one !== id) : [...now, id]));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const result = await run(() => create({ name, stories: picked }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <form onSubmit={(event) => void submit(event)} className="flex w-full max-w-sm flex-col gap-3 rounded-xl bg-background p-4">
        <h2 className="text-lg font-semibold">{t('highlights.new')}</h2>
        <TextField label={t('highlights.name')} value={name} onChange={(event) => setName(event.target.value)} />
        <StoryPick stories={stories} picked={picked} multiple onToggle={toggle} />
        <PickWait loading={loading} />
        <ChangeError error={error} failed="highlights.failed" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle' || picked.length === 0}>
            {t('action.save')}
          </Button>
        </div>
      </form>
    </div>
  );
}
