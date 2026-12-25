import { readFile } from 'node:fs/promises';
import { createLimits } from '../src/middlewares/limits.js';
import { prisma } from '../src/prisma.js';
import { createAccount } from '../src/services/auth.service.js';
import { savePhoto } from '../src/services/photo.service.js';
import { createPost } from '../src/services/post.service.js';
import { changeAvatar, followAccount, updateProfile } from '../src/services/profile.service.js';
import { password, people, type DemoPerson, type DemoPost } from './people.js';

const day = 24 * 60 * 60_000;
const readPicture = (name: string) => readFile(new URL(`pictures/${name}`, import.meta.url));

// No real address ends like this, so it tells our accounts from all others.
const emailOf = (username: string) => `${username}@demo.invalid`;

// Fills the site through its own services. Every step looks first at what is already there,
// so the script can run again, also after it was interrupted.
export async function addDemoData() {
  await checkNames();

  const ids = new Map<string, string>();
  for (const person of people) ids.set(person.username, await addPerson(person));

  for (const { username, follows, posts } of people) {
    const id = ids.get(username)!;
    for (const followed of follows) await followAccount(followed, id);
    for (const post of posts) await addPost(id, post);
  }
}

// Accounts of others are never touched.
async function checkNames() {
  const found = await prisma.account.findMany({
    where: { username: { in: people.map(({ username }) => username) } },
    select: { username: true, email: true },
  });
  const taken = found.filter(({ username, email }) => email !== emailOf(username)).map(({ username }) => username);
  if (taken.length) throw new Error(`These usernames belong to other accounts: ${taken.join(', ')}. Nothing was added.`);
}

async function addPerson({ username, name, bio, locale, avatar }: DemoPerson) {
  const email = emailOf(username);
  const account =
    (await prisma.account.findUnique({ where: { email }, select: { id: true, avatarKey: true } })) ??
    { ...(await createAccount({ email, username, password, locale, theme: 'device' }, email, createLimits())), avatarKey: null };

  // the avatar comes last, so whoever has one is complete
  if (!account.avatarKey) {
    await updateProfile(account.id, { name, bio });
    await changeAvatar(account.id, await readPicture(avatar));
  }
  return account.id;
}

async function addPost(authorId: string, { picture, shape, daysAgo, caption }: DemoPost) {
  const requestId = requestIdOf(picture);
  const where = { authorId, requestId };

  if (!(await prisma.post.findFirst({ where, select: { id: true } }))) {
    const photo = await savePhoto(authorId, await readPicture(picture), shape);
    await createPost(authorId, { requestId, shape, caption, photos: [photo] });
  }
  // a new post has the time of now; an older one is already in its place
  const createdAt = new Date(Date.now() - daysAgo * day);
  await prisma.post.updateMany({ where: { ...where, createdAt: { gt: createdAt } }, data: { createdAt } });
}

// One picture makes one post: post-0070.jpg → 00000000-0000-4000-8000-000000000070.
const requestIdOf = (picture: string) => `00000000-0000-4000-8000-${picture.replace(/\D/g, '').padStart(12, '0')}`;
