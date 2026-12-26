import { PeopleScreen } from '@/features/profile/components/people-screen';
import { usernameOf } from '@/features/profile/username-of';

export default async function FollowingPage({ params }: PageProps<'/[username]/following'>) {
  const username = await usernameOf(params);
  return <PeopleScreen key={username} username={username} side="following" />;
}