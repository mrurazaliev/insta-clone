import { notFound } from 'next/navigation';
import { registerSchema } from '@/features/auth/schema';
import { ProfileScreen } from '@/features/profile/components/profile-screen';

export default async function PersonPage({ params }: PageProps<'/[username]'>) {
  const { username } = await params;
  // an address that cannot be a username is not a profile
  if (!registerSchema.shape.username.safeParse(username).success) notFound();

  return <ProfileScreen key={username} username={username} />;
}