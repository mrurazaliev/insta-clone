'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { errorData } from '@/shared/api/api-error';
import type { TextKey } from '@/shared/lib/i18n';
import { useT } from '@/shared/lib/i18n/use-t';
import { useLeaveQuestion } from '@/shared/lib/use-leave-question';
import { useWaking } from '@/shared/lib/use-waking';
import { Button } from '@/shared/ui/button';
import { Confirm } from '@/shared/ui/confirm';
import { TextField } from '@/shared/ui/text-field';
import { WakingMessage } from '@/shared/ui/waking-message';
import { useUpdateProfileMutation, type Profile } from '../api';
import { profileSchema, type ProfileValues } from '../schema';
import { useAvatar } from '../use-avatar';
import { AvatarField } from './avatar-field';

const valuesOf = ({ name, bio, website }: Profile): ProfileValues => ({ name, bio, website });

export function ProfileForm({ profile }: { profile: Profile }) {
  const t = useT();
  const bioId = useId();
  const [updateProfile, { error, isLoading }] = useUpdateProfileMutation();
  const waking = useWaking(isLoading);
  // the avatar and the text go one after another: a late answer would bring back the old one
  const avatar = useAvatar();
  const [isSaved, setIsSaved] = useState(false);
  const { register, handleSubmit, reset, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: valuesOf(profile),
  });
  const { errors, isDirty } = formState;
  const { isAsking, stay, leave } = useLeaveQuestion(isDirty, { holdsPage: true });

  const save = async (values: ProfileValues) => {
    setIsSaved(false);
    const { data } = await updateProfile(values);
    if (!data) return;
    reset(valuesOf(data));
    setIsSaved(true);
  };

  const fieldError = (name: keyof ProfileValues) => {
    const message = errors[name]?.message as TextKey | undefined;
    return message && t(message);
  };
  const bioError = fieldError('bio');

  return (
    <form noValidate onSubmit={(event) => handleSubmit(save)(event)} className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
      <h1 className="text-xl font-semibold">{t('profile.edit')}</h1>
      <AvatarField profile={profile} avatar={avatar} disabled={isLoading} />
      <TextField label={t('profile.name')} autoComplete="name" readOnly={isLoading} error={fieldError('name')} {...register('name')} />
      <TextField
        label={t('profile.website')}
        inputMode="url"
        autoComplete="url"
        autoCapitalize="none"
        readOnly={isLoading}
        error={fieldError('website')}
        {...register('website')}
      />
      <div className="flex flex-col gap-1">
        <label htmlFor={bioId} className="text-sm text-muted-foreground">
          {t('profile.bio')}
        </label>
        <textarea
          id={bioId}
          rows={4}
          readOnly={isLoading}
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
      {error && (
        <p role="alert" className="text-center text-sm text-danger">
          {t(errorData(error).code === 'too_many_requests' ? 'error.tooManyRequests' : 'error.save')}
        </p>
      )}
      {waking && <WakingMessage />}
      <p role="status" className="text-center text-sm empty:hidden">
        {isSaved && !isDirty && t('settings.saved')}
      </p>
      <Button type="submit" disabled={isLoading || avatar.busy} className="h-11">
        {t(error ? 'action.retry' : 'action.save')}
      </Button>
      {isAsking && (
        <Confirm
          question={t('post.discard')}
          action={t('action.discard')}
          onConfirm={() => {
            leave();
            reset();
          }}
          onCancel={stay}
        />
      )}
    </form>
  );
}
