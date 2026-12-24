import { LoginForm } from '@/features/auth/components/login-form';

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;

  return <LoginForm next={typeof next === 'string' ? next : undefined} />;
}
