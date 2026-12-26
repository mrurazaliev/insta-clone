'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { useWaking } from '@/shared/lib/use-waking';
import { Button } from '@/shared/ui/button';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useUpdateProfileMutation, type Profile } from '../api';
import { profileSchema, type ProfileValues } from '../schema';
import { AvatarField } from './avatar-field';

export function ProfileForm({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const t = useT();
  const bioId = useId();
  const privateId = useId();
  const [updateProfile, { error, isLoading }] = useUpdateProfileMutation();
  const waking = useWaking(isLoading);
  // the avatar and the text go one after another: a late answer would bring back the old one
  const [avatarBusy, setAvatarBusy] = useState(false);
  const { register, handleSubmit, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: profile.name, bio: profile.bio, isPrivate: profile.isPrivate },
  });

  const save = async (values: ProfileValues) => {
    const result = await updateProfile(values);
    if (!result.error) onClose();
  };

  const fieldError = (name: keyof ProfileValues) => {
    const message = formState.errors[name]?.message as TextKey | undefined;
    return message && t(message);
  };
  const bioError = fieldError('bio');

  return (
    <form noValidate onSubmit={(event) => handleSubmit(save)(event)} className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
      <h1 className="text-xl font-semibold">{t('profile.edit')}</h1>
      <AvatarField profile={profile} disabled={isLoading} busy={avatarBusy} onBusy={setAvatarBusy} />
      <TextField label={t('profile.name')} autoComplete="name" error={fieldError('name')} {...register('name')} />
      <div className="flex flex-col gap-1">
        <label htmlFor={bioId} className="text-sm text-muted-foreground">
          {t('profile.bio')}
        </label>
        <textarea
          id={bioId}
          rows={4}
          aria-invalid={!!bioError}
          aria-describedby={bioError ? `${bioId}-error` : undefined}
          className="resize-none rounded-lg border bg-muted px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          {...register('bio')}
        />
        {bioError && (
          <p id={`${bioId}-error`} className="text-sm text-danger">
            {bioError}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          {t('profile.privateAccount')}
          <input
            type="checkbox"
            role="switch"
            aria-describedby={privateId}
            className="relative h-6 w-10 shrink-0 cursor-pointer appearance-none rounded-full bg-muted-foreground transition-colors outline-none before:absolute before:top-0.5 before:left-0.5 before:size-5 before:rounded-full before:bg-background before:transition-transform checked:bg-primary checked:before:translate-x-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            {...register('isPrivate')}
          />
        </label>
        <p id={privateId} className="text-sm text-muted-foreground">
          {t('profile.privateAccountHint')}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.save')}
        </p>
      )}
      {waking && <WakingMessage />}
      <Button type="submit" disabled={isLoading || avatarBusy}>
        {t(error ? 'action.retry' : 'action.save')}
      </Button>
      <Button variant="ghost" disabled={isLoading} onClick={onClose}>
        {t('action.cancel')}
      </Button>
    </form>
  );
}