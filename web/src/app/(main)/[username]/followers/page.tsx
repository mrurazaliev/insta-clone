import { PeopleScreen } from '@/features/profile/components/people-screen';
import { usernameOf } from '@/features/profile/username-of';

export default async function FollowersPage({ params }: PageProps<'/[username]/followers'>) {
  const username = await usernameOf(params);
  return <PeopleScreen key={username} username={username} side="followers" />;
}