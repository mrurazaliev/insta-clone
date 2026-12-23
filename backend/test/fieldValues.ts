// The same list is checked on the site (web/test/auth-schema.test.ts): the two schemas must agree.
export const goodEmails = ['anna@example.com', ' Anna.K+x@Mail.Example.com ', 'a-b@c.co'];
export const badEmails = ['', 'anna', 'a@b', 'a@@b.com', 'a..b@c.com', 'a!b@c.com', 'иван@почта.рф', `${'a'.repeat(250)}@b.com`];

export const goodUsernames = ['a', 'anna_k.1', ' Anna ', '_', 'a'.repeat(30)];
export const badUsernames = ['', '.anna', 'anna.', 'an..na', 'an na', 'анна', 'a-b', 'a'.repeat(31)];

export const goodPasswords = ['12345678', '        ', 'a'.repeat(128)];
export const badPasswords = ['', '1234567', 'a'.repeat(129)];
