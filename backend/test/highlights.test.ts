import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Person } from './posts.js';
import { startStorage } from './storage.js';

await startStorage();
const { createApp } = await import('../src/app.js');
const { prisma } = await import('../src/prisma.js');
const { newPerson } = await import('./posts.js');
const { send } = await import('./chats.js');
const { deleteStories, follow, hoursAgo, savedStory, watch } = await import('./stories.js');
const { makePrivate } = await import('./strangers.js');

vi.stubEnv('TRUST_PROXY', '1');
const app = createApp();

let anna: Person;
let boris: Person;

beforeEach(async () => {
  await prisma.highlight.deleteMany();
  await deleteStories();
  [anna, boris] = await Promise.all([newPerson(app), newPerson(app)]);
});

const ids = (rows: { id: string }[]) => rows.map(({ id }) => id);
const create = (person: Person, name: string, stories: string[]) => person.post('/api/highlights', { name, stories });

describe('folders of Stories', () => {
  it('[016-AC10] [016-AC15] [016-AC37] saves a named folder, trims the name and keeps the first Story as the cover', async () => {
    const first = await savedStory(anna.id);
    const second = await savedStory(anna.id);

    const res = await create(anna, '  Trip  ', [first.id, second.id]);

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Trip');
    expect(res.body.cover.story).toBe(first.id);
    expect((await create(anna, 'Trip', [second.id])).status).toBe(201);

    const renamed = await anna.patch(`/api/highlights/${res.body.id}`, { name: '  Sea  ' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.name).toBe('Sea');
    expect(renamed.body.cover.story).toBe(first.id);
    expect((await anna.patch(`/api/highlights/${res.body.id}`, { name: '   ' })).status).toBe(400);
    expect((await anna.patch(`/api/highlights/${res.body.id}`, { name: '1234567890123456' })).status).toBe(400);
  });

  it('[016-AC11] an active Story of the owner has a picture, like a Story in the archive', async () => {
    const story = await savedStory(anna.id);

    const res = await anna.get(`/api/stories?author=${anna.username}`);

    expect(res.status).toBe(200);
    expect(res.body.stories[0].picture).toContain(story.file.fileKey);
    expect(new URL(res.body.stories[0].picture).searchParams.get('X-Amz-Expires')).toBe('900');
  });

  it('[016-AC11] [016-AC36] takes an active Story and a Story from the archive, and the same Story in two folders', async () => {
    const active = await savedStory(anna.id);
    const archived = await savedStory(anna.id, { createdAt: hoursAgo(25) });

    const one = await create(anna, 'One', [active.id, archived.id]);
    const two = await create(anna, 'Two', [archived.id]);

    expect(one.status).toBe(201);
    expect(ids(one.body.stories)).toEqual([active.id, archived.id]);
    expect(ids(two.body.stories)).toEqual([archived.id]);
  });

  it('[016-AC12] [016-AC13] [016-AC39] removes a Story from a folder, deletes an emptied folder and refuses an empty one', async () => {
    const kept = await savedStory(anna.id, { createdAt: hoursAgo(25) });
    const extra = await savedStory(anna.id);
    const folder = await create(anna, 'Keep', [kept.id, extra.id]);

    expect((await create(anna, 'Empty', [])).status).toBe(400);
    expect((await anna.delete(`/api/highlights/${folder.body.id}/stories/${extra.id}`)).status).toBe(204);
    expect(ids((await anna.get(`/api/highlights/${folder.body.id}`)).body.stories)).toEqual([kept.id]);
    expect(ids((await anna.get('/api/archive/stories')).body.stories)).toEqual([kept.id]);

    expect((await anna.delete(`/api/highlights/${folder.body.id}/stories/${kept.id}`)).status).toBe(204);
    expect((await anna.get(`/api/highlights/${folder.body.id}`)).status).toBe(404);
    expect(ids((await anna.get('/api/archive/stories')).body.stories)).toEqual([kept.id]);

    const again = await create(anna, 'Gone', [extra.id]);
    expect((await anna.delete(`/api/highlights/${again.body.id}`)).status).toBe(204);
    expect(await prisma.story.findUnique({ where: { id: extra.id } })).not.toBeNull();
  });

  it('[016-AC14] keeps an expired Story in the folder with its likes and comments', async () => {
    const story = await savedStory(anna.id);
    await watch(story.id, boris.id, { likedAt: new Date() });
    await prisma.storyComment.create({ data: { storyId: story.id, authorId: boris.id, requestId: randomUUID(), text: 'hi' } });
    const folder = await create(anna, 'Old', [story.id]);
    await prisma.story.update({ where: { id: story.id }, data: { createdAt: hoursAgo(25) } });

    const res = await anna.get(`/api/highlights/${folder.body.id}`);

    expect(res.status).toBe(200);
    expect(res.body.stories[0]).toMatchObject({ id: story.id, comments: 1, views: 1 });
    expect(res.body.stories[0].picture).toContain(story.file.fileKey);
    expect(new URL(res.body.stories[0].picture).searchParams.get('X-Amz-Expires')).toBe('900');
  });

  it('[016-AC10] [016-AC15] a Story without a file does not break Highlights', async () => {
    const photo = await savedStory(anna.id);
    const bare = await prisma.story.create({ data: { authorId: anna.id, requestId: randomUUID(), color: '#102030' } });

    const mixed = await create(anna, 'Mix', [photo.id, bare.id]);
    const onlyBare = await create(anna, 'Bare', [bare.id]);

    expect(mixed.status).toBe(201);
    expect(ids(mixed.body.stories)).toEqual([photo.id, bare.id]);
    expect(mixed.body.stories[1].kind).toBe('post');
    expect(onlyBare.status).toBe(201);
    expect(onlyBare.body.cover.story).toBe(bare.id);
    expect(onlyBare.body.cover.picture).toBeNull();

    const opened = await anna.get(`/api/highlights/${mixed.body.id}/stories/${bare.id}`);
    expect(opened.status).toBe(200);
    expect(opened.body.story).toMatchObject({ id: bare.id, kind: 'post' });
    expect(opened.body.links).toEqual({ post: null });

    const listed = await anna.get(`/api/highlights?author=${anna.username}`);
    expect(listed.status).toBe(200);
    expect(listed.body.highlights.map(({ id }: { id: string }) => id)).toEqual([onlyBare.body.id, mixed.body.id]);
  });

  it('[016-AC35] takes a deleted Story out of every folder', async () => {
    const story = await savedStory(anna.id);
    const other = await savedStory(anna.id);
    const folder = await create(anna, 'Live', [story.id, other.id]);

    expect((await anna.delete(`/api/stories/${story.id}`)).status).toBe(204);

    expect(ids((await anna.get(`/api/highlights/${folder.body.id}`)).body.stories)).toEqual([other.id]);
  });

  it('[016-AC38] [016-AC42] refuses the 101st folder, the 101st Story and the 21st folder in an hour, and lists by 20', async () => {
    const story = await savedStory(anna.id);
    await prisma.highlight.createMany({
      data: Array.from({ length: 100 }, (_, n) => ({ ownerId: anna.id, name: `n${n}`, createdAt: hoursAgo(2) })),
    });
    expect((await create(anna, 'More', [story.id])).status).toBe(400);

    await prisma.highlight.deleteMany();
    const full = await prisma.highlight.create({ data: { ownerId: anna.id, name: 'Full' } });
    const many = await Promise.all(Array.from({ length: 100 }, () => savedStory(anna.id)));
    await prisma.highlightStory.createMany({ data: many.map(({ id }) => ({ highlightId: full.id, storyId: id })) });
    expect((await anna.post(`/api/highlights/${full.id}/stories`, { story: story.id })).status).toBe(400);

    await prisma.highlight.deleteMany();
    await prisma.highlight.createMany({
      data: Array.from({ length: 20 }, (_, n) => ({ ownerId: anna.id, name: `h${n}` })),
    });
    expect((await create(anna, 'Hour', [story.id])).status).toBe(429);

    await prisma.highlight.deleteMany();
    const listed = await Promise.all(Array.from({ length: 21 }, (_, n) => prisma.highlight.create({ data: { ownerId: anna.id, name: `p${n}` } })));
    await prisma.highlightStory.createMany({ data: listed.map(({ id }) => ({ highlightId: id, storyId: story.id })) });
    const first = await anna.get(`/api/highlights?author=${anna.username}`);
    const second = await anna.get(`/api/highlights?author=${anna.username}&after=${first.body.next}`);
    expect(first.body.highlights).toHaveLength(20);
    expect(second.body.highlights).toHaveLength(1);
  });

  it('[016-AC19] another person cannot change a folder', async () => {
    const story = await savedStory(anna.id);
    const folder = await create(anna, 'Mine', [story.id]);

    expect((await boris.patch(`/api/highlights/${folder.body.id}`, { name: 'No' })).status).toBe(403);
    expect((await boris.delete(`/api/highlights/${folder.body.id}`)).status).toBe(403);
    expect((await prisma.highlight.findUniqueOrThrow({ where: { id: folder.body.id } })).name).toBe('Mine');
  });
});

describe('who sees Highlights and kept Stories', () => {
  it('[016-AC16] [016-AC32] gives Highlights to those who may see the Stories, and lets a watched Story be opened again', async () => {
    const story = await savedStory(anna.id);
    const folder = await create(anna, 'Open', [story.id]);
    await watch(story.id, boris.id);

    const open = await boris.get(`/api/highlights?author=${anna.username}`);
    const again = await boris.get(`/api/highlights/${folder.body.id}/stories/${story.id}`);
    expect(open.status).toBe(200);
    expect(open.body.highlights.map(({ id }: { id: string }) => id)).toEqual([folder.body.id]);
    expect(again.status).toBe(200);
    expect(new URL(again.body.links.file).searchParams.get('X-Amz-Expires')).toBe('900');
    expect((await boris.get(`/api/stories/${story.id}/links`)).status).toBe(404);

    const own = await anna.get(`/api/highlights/${folder.body.id}`);
    const foreign = await boris.get(`/api/highlights/${folder.body.id}`);
    expect(own.status).toBe(200);
    expect(foreign.status).toBe(200);
    expect(own.body).toMatchObject({ author: anna.username, own: true });
    expect(foreign.body).toMatchObject({ author: anna.username, own: false });
    expect(own.body.ownerId).toBeUndefined();
    expect(foreign.body.ownerId).toBeUndefined();
    expect(own.body.id).toBe(folder.body.id);

    await makePrivate(anna.id);
    expect((await boris.get(`/api/highlights?author=${anna.username}`)).status).toBe(404);
    await follow(boris.id, [anna]);
    expect((await boris.get(`/api/highlights?author=${anna.username}`)).status).toBe(200);
  });

  it('[016-AC18] a guest gets login_required', async () => {
    const story = await savedStory(anna.id);
    const folder = await create(anna, 'Open', [story.id]);

    for (const path of [`/api/highlights?author=${anna.username}`, `/api/highlights/${folder.body.id}`]) {
      const res = await request(app).get(path);
      expect([res.status, res.body.code]).toEqual([401, 'login_required']);
    }
    expect((await request(app).post('/api/highlights').send({ name: 'No', stories: [story.id] })).status).toBe(401);
  });

  it('[016-AC33] [016-AC34] after 24 hours saved comments stay, new likes are refused, and the author sees viewers', async () => {
    const story = await savedStory(anna.id);
    await watch(story.id, boris.id, { likedAt: new Date() });
    await prisma.storyComment.create({ data: { storyId: story.id, authorId: boris.id, requestId: randomUUID(), text: 'kept' } });
    await create(anna, 'Old', [story.id]);
    await prisma.story.update({ where: { id: story.id }, data: { createdAt: hoursAgo(25) } });

    const comments = await boris.get(`/api/stories/${story.id}/comments`);
    expect(comments.status).toBe(200);
    expect(comments.body.comments.map(({ text }: { text: string }) => text)).toEqual(['kept']);
    expect((await boris.put(`/api/stories/${story.id}/like`)).status).toBe(404);
    expect((await boris.post(`/api/stories/${story.id}/comments`, { requestId: randomUUID(), text: 'new' })).status).toBe(404);

    const viewers = await anna.get(`/api/stories/${story.id}/viewers`);
    expect(viewers.status).toBe(200);
    expect(viewers.body).toMatchObject({ views: 1, likes: 1 });
    expect((await anna.get(`/api/archive/stories/${story.id}`)).body.views).toBe(1);
  });

  it('[016-AC41] a Story in Highlights still opens from a chat after 24 hours', async () => {
    const story = await savedStory(anna.id);
    await watch(story.id, boris.id);
    const message = await send(boris, anna.username, 'see', { story: story.id });
    await create(anna, 'Chat', [story.id]);
    await prisma.story.update({ where: { id: story.id }, data: { createdAt: hoursAgo(25) } });

    const opened = await boris.get(`/api/messages/${message.body.id}/story`);
    expect(opened.status).toBe(200);
    expect(opened.body.story.id).toBe(story.id);
  });
});
