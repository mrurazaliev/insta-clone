import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createLimits } from '../src/middlewares/limits.js';
import { prisma } from '../src/prisma.js';
import { createAccount } from '../src/services/auth.service.js';
import { markRead } from '../src/services/chat.service.js';
import { addCommentLike } from '../src/services/commentLike.service.js';
import { followAccount } from '../src/services/follow.service.js';
import { savePhoto } from '../src/services/photo.service.js';
import { sendMessage } from '../src/services/message.service.js';
import { createComment as commentPost } from '../src/services/postComment.service.js';
import { addLike as likePost } from '../src/services/postLike.service.js';
import { createPost } from '../src/services/post.service.js';
import { changeAvatar, updateProfile } from '../src/services/profile.service.js';
import { saveReaction } from '../src/services/reaction.service.js';
import { createReel } from '../src/services/reel.service.js';
import { saveReelCover, saveReelVideo } from '../src/services/reelFile.service.js';
import { addRepost } from '../src/services/repost.service.js';
import { createStory } from '../src/services/story.service.js';
import { createComment } from '../src/services/storyComment.service.js';
import { saveStoryFile } from '../src/services/storyFile.service.js';
import { addLike, addView } from '../src/services/storyView.service.js';
import { chats, responses, type DemoChat, type DemoComment, type DemoResponse } from './life.js';
import { people, type DemoPerson, type DemoPost, type DemoReel, type DemoStory } from './people.js';

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const readPicture = (name: string) => readFile(new URL(`pictures/${name}`, import.meta.url));
const readReel = (name: string) => readFile(new URL(`reels/${name}`, import.meta.url));

// No real address ends like this, so it tells our accounts from all others.
const emailOf = (username: string) => `${username}@demo.invalid`;

// Fills the site through its own services. Every step looks first at what is already there,
// so the script can run again, also after it was interrupted.
export async function addDemoData(password: string) {
  await checkNames();

  const ids = new Map<string, string>();
  for (const person of people) ids.set(person.username, await addPerson(person, password));
  const idOf = (username: string) => ids.get(username)!;

  for (const { username, follows, posts, reels } of people) {
    const id = idOf(username);
    for (const followed of follows) await followAccount(followed, id);
    for (const post of posts) await addPost(id, post);
    for (const reel of reels) await addReel(id, reel);
  }
  const posts = await findPosts([...ids.values()]);

  for (const { username, stories } of people) {
    for (const story of stories) {
      const added = await addStory(idOf(username), posts, story);
      if (!added) continue;
      const { id: storyId, requestId } = added;
      for (const viewer of story.seenBy) await addView(idOf(viewer), storyId);
      for (const viewer of story.likedBy) await addLike(idOf(viewer), storyId);
      // nobody comments on a Story twice here, so its own requestId is enough
      for (const { author, text } of story.comments) await createComment(idOf(author), storyId, { requestId, text });
    }
  }

  for (const response of responses) await addResponse(ids, posts, response);
  for (const [i, chat] of chats.entries()) await addChat(ids, posts, chat, i + 1);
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
  await prisma.post.updateMany(moveTo(ago(daysAgo * day), where));
}

async function addReel(authorId: string, { cover, video, daysAgo, caption }: DemoReel) {
  const requestId = requestIdOf(cover);
  const where = { authorId, requestId };

  if (!(await prisma.post.findFirst({ where, select: { id: true } }))) {
    const files = { video: await saveReelVideo(authorId, await readReel(video)), cover: await saveReelCover(authorId, await readReel(cover)) };
    await createReel(authorId, { requestId, caption, isAi: false, ...files });
  }
  await prisma.post.updateMany(moveTo(ago(daysAgo * day), where));
}

type Posts = Awaited<ReturnType<typeof findPosts>>;

// The posts and Reels of the demo people that are still there, by their requestId.
async function findPosts(authorIds: string[]) {
  const found = await prisma.post.findMany({
    where: { authorId: { in: authorIds }, deletedAt: null },
    select: { id: true, authorId: true, requestId: true, createdAt: true },
  });
  return new Map(found.map((post) => [post.requestId, post]));
}

// Likes, comments and reposts of one post. Their dates are counted from the date of the post, all within its first day.
async function addResponse(ids: Map<string, string>, posts: Posts, { picture, likes, comments = [], repostedBy = [] }: DemoResponse) {
  const post = posts.get(requestIdOf(picture));
  if (!post) return;
  const { id: postId } = post;
  const later = (time: number) => new Date(post.createdAt.getTime() + time);

  const author = people.find(({ username }) => ids.get(username) === post.authorId)!;
  for (const [i, username] of likersOf(author.username, Number(numberOf(picture))).slice(0, likes).entries()) {
    const accountId = ids.get(username)!;
    await likePost(accountId, postId);
    await prisma.postLike.updateMany(moveTo(later(10 * minute + i * 40 * minute), { postId, accountId }));
  }
  for (const [i, comment] of comments.entries()) {
    await addComment(ids, postId, comment, `${numberOf(picture)}${i}`, later(hour + i * 2 * hour));
  }
  for (const [i, username] of repostedBy.entries()) {
    const accountId = ids.get(username)!;
    await addRepost(accountId, postId);
    await prisma.repost.updateMany(moveTo(later(3 * hour + i * hour), { postId, accountId }));
  }
}

// Whoever follows the author likes first, then the others, each time beginning with somebody else.
function likersOf(author: string, start: number) {
  const others = people.filter(({ username }) => username !== author);
  const turned = others.map((_, i) => others[(start + i) % others.length]!);
  const isFollower = ({ follows }: DemoPerson) => follows.includes(author);
  return [...turned.filter(isFollower), ...turned.filter((person) => !isFollower(person))].map(({ username }) => username);
}

async function addComment(ids: Map<string, string>, postId: string, { author, text, likedBy = [], answers = [] }: DemoComment, place: string, at: Date) {
  const later = (time: number) => new Date(at.getTime() + time);
  const write = async (username: string, data: { text: string; answerTo?: string }, place: string, at: Date) => {
    const { comment } = await commentPost(ids.get(username)!, postId, { requestId: requestIdOf(place), ...data });
    await prisma.postComment.updateMany(moveTo(at, { id: comment.id }));
    return comment.id;
  };

  const commentId = await write(author, { text }, `${place}0`, at);
  for (const [i, answer] of answers.entries()) {
    await write(answer.author, { text: answer.text, answerTo: commentId }, `${place}${i + 1}`, later((i + 1) * 20 * minute));
  }
  for (const [i, username] of likedBy.entries()) {
    const accountId = ids.get(username)!;
    await addCommentLike(accountId, postId, commentId);
    await prisma.postCommentLike.updateMany(moveTo(later((i + 1) * 5 * minute), { commentId, accountId }));
  }
}

async function addChat(ids: Map<string, string>, posts: Posts, { people: [one, other], hoursAgo, isUnread, messages }: DemoChat, place: number) {
  const peerOf = (username: string) => (username === one ? other : one);

  for (const [i, { from, text, post, reaction }] of messages.entries()) {
    const authorId = ids.get(from)!;
    const where = { authorId, requestId: requestIdOf(`${place}${String(i).padStart(2, '0')}`) };
    const attached = post && posts.get(requestIdOf(post));
    // the post was deleted since
    if (post && !attached) continue;

    const find = () => prisma.message.findFirst({ where, select: { id: true, chatId: true, number: true, deletedAt: true } });
    // sending a deleted message again would be refused
    if (!(await find())) {
      const { requestId } = where;
      await sendMessage(authorId, peerOf(from), attached ? { requestId, post: attached.id, text } : { requestId, text: text! });
    }
    const { id, chatId, number, deletedAt } = (await find())!;
    await prisma.message.updateMany(moveTo(ago(hoursAgo * hour + (messages.length - 1 - i) * 6 * minute), where));

    const readerId = ids.get(peerOf(from))!;
    const reacted = { messageId: id, accountId: readerId };
    // a repeated reaction would count as a change of the chat
    if (reaction && !deletedAt && !(await prisma.reaction.findFirst({ where: reacted }))) await saveReaction(readerId, id, reaction);

    if (i < messages.length - 1) continue;
    await markRead(authorId, peerOf(from), number);
    await markRead(readerId, from, isUnread ? number - 1 : number);
    const { _max } = await prisma.message.aggregate({ where: { chatId, deletedAt: null }, _max: { createdAt: true } });
    await prisma.chat.update({ where: { id: chatId }, data: { lastAt: _max.createdAt } });
  }
}

const ago = (time: number) => new Date(Date.now() - time);

// The services give everything new the time of now; what is older than its place already stands there.
const moveTo = <Where>(createdAt: Date, where: Where) => ({ where: { ...where, createdAt: { gt: createdAt } }, data: { createdAt } });

// A Story lives for 24 hours, then the next run adds a fresh one. The end of its requestId tells which picture it is.
async function addStory(authorId: string, posts: Posts, story: DemoStory) {
  const number = numberOf(story.post ?? story.picture);
  const shown = await prisma.story.findFirst({
    where: { authorId, requestId: { endsWith: number }, deletedAt: null, createdAt: { gt: new Date(Date.now() - day) } },
    select: { id: true, requestId: true },
  });
  if (shown) return shown;

  const requestId = randomUUID().slice(0, -12) + number;
  if (story.post !== undefined) {
    const post = posts.get(requestIdOf(story.post));
    // the post was deleted since
    if (!post) return null;
    const { story: saved } = await createStory(authorId, { requestId, post: post.id });
    return { id: saved.id, requestId };
  }

  const { picture, video, color, mention } = story;
  const photo = await saveStoryFile(authorId, await readPicture(picture), 'photo');
  const files = video ? { file: await saveStoryFile(authorId, await readPicture(video), 'video'), cover: photo } : { file: photo };
  const mentions = mention ? [{ username: mention, x: 50, y: 75 }] : [];
  const { story: saved } = await createStory(authorId, { requestId, ...files, color, mentions });
  return { id: saved.id, requestId };
}

// post-0070.jpg → 000000000070, the last part of a UUID
const numberOf = (picture: string) => picture.replace(/\D/g, '').padStart(12, '0');
// one picture makes one post
const requestIdOf = (picture: string) => `00000000-0000-4000-8000-${numberOf(picture)}`;
