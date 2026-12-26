import { CloseFriendsScreen } from '@/features/instants/components/close-friends-screen';
import { usernameOf } from '@/features/profile/username-of';

export default async function CloseFriendsPage({ params }: PageProps<'/[username]/close-friends'>) {
  const username = await usernameOf(params);
  return <CloseFriendsScreen key={username} username={username} />;
}
