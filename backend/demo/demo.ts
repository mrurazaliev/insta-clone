import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createLimits } from '../src/middlewares/limits.js';
import { prisma } from '../src/prisma.js';
import { createAccount } from '../src/services/auth.service.js';
import { followAccount } from '../src/services/follow.service.js';
import { savePhoto } from '../src/services/photo.service.js';
import { createPost } from '../src/services/post.service.js';
import { changeAvatar, updateProfile } from '../src/services/profile.service.js';
import { createStory } from '../src/services/story.service.js';
import { createComment } from '../src/services/storyComment.service.js';
import { saveStoryFile } from '../src/services/storyFile.service.js';
import { addLike, addView } from '../src/services/storyView.service.js';
import { people, type DemoPerson, type DemoPost, type DemoStory } from './people.js';

const day = 24 * 60 * 60_000;
const readPicture = (name: string) => readFile(new URL(`pictures/${name}`, import.meta.url));

// No real address ends like this, so it tells our accounts from all others.
const emailOf = (username: string) => `${username}@demo.invalid`;

// Fills the site through its own services. Every step looks first at what is already there,
// so the script can run again, also after it was interrupted.
export async function addDemoData(password: string) {
  await checkNames();

  const ids = new Map<string, string>();
  for (const person of people) ids.set(person.username, await addPerson(person, password));
  const idOf = (username: string) => ids.get(username)!;

  for (const { username, follows, posts, stories } of people) {
    const id = idOf(username);
    for (const followed of follows) await followAccount(followed, id);
    for (const post of posts) await addPost(id, post);

    for (const story of stories) {
      const { id: storyId, requestId } = await addStory(id, story);
      for (const viewer of story.seenBy) await addView(idOf(viewer), storyId);
      for (const viewer of story.likedBy) await addLike(idOf(viewer), storyId);
      // nobody comments on a Story twice here, so its own requestId is enough
      for (const { author, text } of story.comments) await createComment(idOf(author), storyId, { requestId, text });
    }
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

async function addPerson({ username, name, bio, locale, avatar }: DemoPerson, password: string) {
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
    await createPost(authorId, { requestId, shape, caption, isAi: false, photos: [photo] });
  }
  // a new post has the time of now; an older one is already in its place
  const createdAt = new Date(Date.now() - daysAgo * day);
  await prisma.post.updateMany({ where: { ...where, createdAt: { gt: createdAt } }, data: { createdAt } });
}

// A Story lives for 24 hours, then the next run adds a fresh one. The end of its requestId tells which picture it is.
async function addStory(authorId: string, { picture, video, color, mention }: DemoStory) {
  const shown = await prisma.story.findFirst({
    where: { authorId, requestId: { endsWith: numberOf(picture) }, deletedAt: null, createdAt: { gt: new Date(Date.now() - day) } },
    select: { id: true, requestId: true },
  });
  if (shown) return shown;

  const photo = await saveStoryFile(authorId, await readPicture(picture), 'photo');
  const files = video ? { file: await saveStoryFile(authorId, await readPicture(video), 'video'), cover: photo } : { file: photo };
  const requestId = randomUUID().slice(0, -12) + numberOf(picture);
  const mentions = mention ? [{ username: mention, x: 50, y: 75 }] : [];
  const { story } = await createStory(authorId, { requestId, ...files, color, mentions });
  return { id: story.id, requestId };
}

// post-0070.jpg → 000000000070, the last part of a UUID
const numberOf = (picture: string) => picture.replace(/\D/g, '').padStart(12, '0');
// one picture makes one post
const requestIdOf = (picture: string) => `00000000-0000-4000-8000-${numberOf(picture)}`;
