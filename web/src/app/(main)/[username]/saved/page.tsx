import { ProfileScreen } from '@/features/profile/components/profile-screen';
import { usernameOf } from '@/features/profile/username-of';

export default async function SavedPage({ params }: PageProps<'/[username]/saved'>) {
  const username = await usernameOf(params);
  return <ProfileScreen key={username} username={username} tab="saved" />;
}
