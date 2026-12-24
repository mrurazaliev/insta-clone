import { describe, expect, it } from 'vitest';
// the same lists the server's schema is checked with (plan 002, D4)
import { badEmails, badPasswords, badUsernames, goodEmails, goodPasswords, goodUsernames } from '../../backend/test/fieldValues';
import { registerSchema } from '../src/features/auth/schema';

const good = { email: 'anna@example.com', username: 'anna', password: 'secret pass' };

const errorOf = (field: keyof typeof good, value: string) => {
  const result = registerSchema.safeParse({ ...good, [field]: value });
  return result.success ? undefined : result.error.issues.map((issue) => issue.message);
};

describe('[002-AC12] the form says what is wrong with a field', () => {
  it.each([
    ...goodEmails.map((value) => ['email', value] as const),
    ...goodUsernames.map((value) => ['username', value] as const),
    ...goodPasswords.map((value) => ['password', value] as const),
  ])('accepts %s %j', (field, value) => {
    expect(errorOf(field, value)).toBeUndefined();
  });

  it.each([
    ...badEmails.map((value) => ['email', value, value ? 'error.email' : 'error.required'] as const),
    ...badUsernames.map((value) => ['username', value, value ? 'error.username' : 'error.required'] as const),
    ...badPasswords.map(
      (value) => ['password', value, !value ? 'error.required' : value.length < 8 ? 'error.passwordShort' : 'error.passwordLong'] as const,
    ),
  ])('refuses %s %j', (field, value, message) => {
    expect(errorOf(field, value)).toEqual([message]);
  });

  it('removes edge spaces and capital letters, but not from the password', () => {
    expect(registerSchema.parse({ email: ' Anna@Example.com ', username: ' Anna ', password: ' Secret Pass ' })).toEqual({
      email: 'anna@example.com',
      username: 'anna',
      password: ' Secret Pass ',
    });
  });
});
