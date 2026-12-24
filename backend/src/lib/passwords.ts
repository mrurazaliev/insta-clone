import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';

// argon2id with its own salt: slow to guess even with a stolen database (ADR-0005)
const options = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string) => argon2.hash(password, options);
export const verifyPassword = (hash: string, password: string) => argon2.verify(hash, password);

// Checked when there is no such account, so the answer takes the same time.
export const unknownHash = hashPassword(randomBytes(32).toString('hex'));
