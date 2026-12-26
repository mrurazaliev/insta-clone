'use client';

import { useState } from 'react';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { Button } from '@/shared/ui/button';
import { ChangeError } from '@/shared/ui/change-error';
import { Dialog } from '@/shared/ui/dialog';
import { TextField } from '@/shared/ui/text-field';
import { useRenameHighlightMutation } from '../api';

export function RenameForm({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const t = useT();
  const [rename] = useRenameHighlightMutation();
  const { run, state } = useChange();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<unknown>();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const result = await run(() => rename({ id, name: value }));
    if (!result) return;
    setError(result.error);
    if (!result.error) onClose();
  };

  return (
    <Dialog title={t('highlights.rename')} locked={state !== 'idle'} onClose={onClose}>
      <form onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col gap-3 p-4">
          <TextField label={t('highlights.name')} value={value} onChange={(event) => setValue(event.target.value)} />
          <ChangeError error={error} failed="highlights.failed" />
        </div>
        <div className="flex justify-end gap-2 border-t p-3">
          <Button type="button" variant="ghost" onClick={onClose}>
            {t('action.cancel')}
          </Button>
          <Button type="submit" disabled={state !== 'idle'}>
            {t('highlights.rename')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
