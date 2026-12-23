import { RegisterForm } from '@/features/auth/components/register-form';

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
  const { next } = await searchParams;

  return <RegisterForm next={typeof next === 'string' ? next : undefined} />;
}
