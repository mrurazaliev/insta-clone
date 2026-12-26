import { ProfileScreen } from '@/features/profile/components/profile-screen';
import { usernameOf } from '@/features/profile/username-of';

export default async function RepostsPage({ params }: PageProps<'/[username]/reposts'>) {
  const username = await usernameOf(params);
  return <ProfileScreen key={username} username={username} tab="reposts" />;
}
