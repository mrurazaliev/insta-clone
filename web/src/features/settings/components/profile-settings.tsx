'use client';

import { MyProfile } from '@/features/profile/components/my-profile';
import { ProfileForm } from '@/features/profile/components/profile-form';

export const ProfileSettings = () => <MyProfile>{(profile) => <ProfileForm profile={profile} />}</MyProfile>;
