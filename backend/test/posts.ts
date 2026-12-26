import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import request from 'supertest';
import type { Prisma } from '../src/generated/prisma/client.js';
import { prisma } from '../src/prisma.js';
import { signUp } from './helpers.js';

// Import this file after the storage of the tests has started.

// An account that is logged in and can ask for anything.
export async function newPerson(app: Express) {
  const { cookie, body } = await signUp(app);
  const { id } = await prisma.account.findUniqueOrThrow({ where: { username: body.username } });
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete') => (path: string, data?: object) =>
    request(app)[method](path).set('Cookie', cookie).send(data);

  return { id, username: body.username, cookie, get: send('get'), post: send('post'), put: send('put'), patch: send('patch'), delete: send('delete') };
}

export type Person = Awaited<ReturnType<typeof newPerson>>;

// Photos that wait for a post, without files.
export async function waitingPhotos(ownerId: string, count = 1, changes: Partial<Prisma.PhotoUncheckedCreateInput> = {}) {
  const photos = Array.from({ length: count }, () => ({
    id: randomUUID(),
    ownerId,
    shape: 'square' as const,
    fileKey: randomUUID(),
    smallKey: randomUUID(),
    ready: true,
    ...changes,
  }));
  await prisma.photo.createMany({ data: photos });
  return photos;
}

// A post as it lies in the database.
export async function savedPost(authorId: string, changes: Partial<Prisma.PostUncheckedCreateInput> = {}) {
  const post = await prisma.post.create({
    data: { authorId, requestId: randomUUID(), shape: 'square', caption: 'a caption', ...changes },
  });
  const photos = await waitingPhotos(authorId, 1, { postId: post.id, position: 0 });
  return { ...post, photos };
}

// The video of a photo, as it lies in the database.
export const videoOf = (photoId: string, changes: Partial<Prisma.PostVideoUncheckedCreateInput> = {}) =>
  prisma.postVideo.create({ data: { photoId, fileKey: randomUUID(), hasSound: true, ready: true, ...changes } });
