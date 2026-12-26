'use client';

import { useState } from 'react';
import { useUpdateProfileMutation, type Profile } from '@/features/profile/api';
import { MyProfile } from '@/features/profile/components/my-profile';
import { useChange } from '@/shared/api/use-change';
import { useT } from '@/shared/lib/i18n/use-t';
import { ChangeError } from '@/shared/ui/change-error';
import { Confirm } from '@/shared/ui/confirm';
import { Switch } from '@/shared/ui/switch';
import { WakingMessage } from '@/shared/ui/waking-message';

export function PrivacySettings() {
  const t = useT();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <h1 className="text-xl font-semibold">{t('settings.privacy')}</h1>
      <MyProfile>{(profile) => <PrivateAccount profile={profile} />}</MyProfile>
    </div>
  );
}

// Saved at once. Opening the account cannot be undone for those who wait, so it is asked about first.
function PrivateAccount({ profile }: { profile: Profile }) {
  const t = useT();
  const [updateProfile] = useUpdateProfileMutation();
  const { run, state, waking } = useChange();
  const [wanted, setWanted] = useState<boolean>();
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<unknown>();

  const save = async (isPrivate: boolean) => {
    setIsAsking(false);
    setError(undefined);
    setWanted(isPrivate);
    setError((await run(() => updateProfile({ isPrivate })))?.error);
    setWanted(undefined);
  };

  const change = (isPrivate: boolean) => {
    if (state !== 'idle') return;
    if (isPrivate) void save(true);
    else setIsAsking(true);
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border p-4 [&_label]:min-h-11 md:[&_label]:min-h-0">
      <Switch
        label={t('profile.privateAccount')}
        hint={t('profile.privateAccountHint')}
        checked={wanted ?? profile.isPrivate}
        // not `disabled`: the focus would be lost when it is pressed
        aria-disabled={state !== 'idle'}
        onChange={(event) => change(event.target.checked)}
      />
      {waking && <WakingMessage className="text-sm" />}
      <ChangeError error={error} failed="error.save" />
      {isAsking && (
        <Confirm
          question={t('settings.makePublicQuestion')}
          action={t('settings.makePublic')}
          onConfirm={() => void save(false)}
          onCancel={() => setIsAsking(false)}
        />
      )}
    </div>
  );
}
