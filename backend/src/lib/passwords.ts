import argon2 from 'argon2';

// argon2id with its own salt: slow to guess even with a stolen database (ADR-0005)
const options = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => argon2.hash(password, options);
