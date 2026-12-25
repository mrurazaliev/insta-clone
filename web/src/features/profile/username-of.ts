import { notFound } from 'next/navigation';
import { usernameSchema } from '@/shared/lib/username';

// The username from the address of a page. An address that cannot be a username is not a profile.
export async function usernameOf(params: Promise<{ username: string }>) {
  const { username } = await params;
  if (!usernameSchema.safeParse(username).success) notFound();
  return username;
}