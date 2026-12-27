import type { Prisma } from '../generated/prisma/client.js';
import { lockAccount } from '../lib/lockAccount.js';
import { noteLifetime, visibleNotes } from '../lib/visibleNotes.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { findSong } from '../songs.js';
import type { NewNote } from '../validation/note.schema.js';
import { avatarLink } from './file.service.js';

const mostNotes = 50;

const noteFields = {
  id: true,
  accountId: true,
  text: true,
  songId: true,
  audience: true,
  createdAt: true,
  account: { select: { username: true, name: true, avatarKey: true } },
} satisfies Prisma.NoteSelect;

async function toNote({ accountId, songId, audience, account, ...note }: Prisma.NoteGetPayload<{ select: typeof noteFields }>, viewerId: string) {
  return {
    ...note,
    username: account.username,
    name: account.name,
    avatar: await avatarLink(account.avatarKey),
    song: findSong(songId),
    // whom it was written for is known only to its author
    ...(accountId === viewerId && { audience }),
  };
}

// Mine and those of others, the newest first.
export async function readNotes(viewerId: string) {
  const [mine, others] = await Promise.all([
    prisma.note.findFirst({ where: { AND: [visibleNotes(viewerId), { accountId: viewerId }] }, select: noteFields }),
    prisma.note.findMany({
      where: { AND: [visibleNotes(viewerId), { accountId: { not: viewerId } }] },
      select: noteFields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: mostNotes,
    }),
  ]);
  return { mine: mine && (await toNote(mine, viewerId)), notes: await Promise.all(others.map((note) => toNote(note, viewerId))) };
}

export async function readNote(viewerId: string, username: string) {
  const found = await prisma.note.findFirst({ where: { AND: [visibleNotes(viewerId), { account: { username: username.toLowerCase() } }] }, select: noteFields });
  if (!found) throw new ApiError('not_found');
  return toNote(found, viewerId);
}

// The new note takes the place of the old one and gets an id of its own, so an answer to the old one finds nothing.
// The same `requestId` again changes nothing: the site repeats a request when the answer was lost (ADR-0013).
export async function saveNote(accountId: string, { requestId, text, song, audience }: NewNote) {
  const saved = await lockAccount(accountId, async (tx) => {
    const before = await tx.note.findUnique({ where: { accountId }, select: { ...noteFields, requestId: true } });
    if (before?.requestId === requestId) return before;
    await tx.note.deleteMany({ where: { accountId } });
    return tx.note.create({ data: { accountId, requestId, text: text || null, songId: song, audience }, select: noteFields });
  });
  const { id, text: words, songId, createdAt, account } = saved;
  return toNote({ id, accountId, text: words, songId, audience: saved.audience, createdAt, account }, accountId);
}

export async function deleteNote(accountId: string) {
  await prisma.note.deleteMany({ where: { accountId } });
}

// What a message keeps of the note it answers: the note itself goes away after a day (037, D3).
export async function wordsOfNote(tx: Prisma.TransactionClient, id: string, viewerId: string, authorId: string) {
  const note = await tx.note.findFirst({ where: { AND: [visibleNotes(viewerId), { id, accountId: authorId }] }, select: { text: true, songId: true } });
  if (!note) throw new ApiError('attachment_gone');
  return note.text ?? findSong(note.songId)?.title ?? '';
}

export async function cleanNotes() {
  await prisma.note.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - noteLifetime) } } });
}
