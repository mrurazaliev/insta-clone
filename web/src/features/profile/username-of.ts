import { notFound } from 'next/navigation';
import { registerSchema } from '@/features/auth/schema';

// The username from the address of a page. An address that cannot be a username is not a profile.
export async function usernameOf(params: Promise<{ username: string }>) {
  const { username } = await params;
  if (!registerSchema.shape.username.safeParse(username).success) notFound();
  return username;
}