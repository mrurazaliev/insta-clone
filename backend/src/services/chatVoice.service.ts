import { randomUUID } from 'node:crypto';
import { deleteUnused } from '../lib/deleteUnused.js';
import { inTurn } from '../lib/inTurn.js';
import { lockAccount } from '../lib/lockAccount.js';
import { rebuildVoice } from '../lib/video/rebuildVoice.js';
import { ApiError } from '../middlewares/errors.js';
import { prisma } from '../prisma.js';
import { saveFile } from './file.service.js';

const voicesPerHour = 60;
const hour = 60 * 60_000;
// the site waits 120 seconds for a voice message
const patience = 30_000;

// Saves a voice message that waits for its message and returns its id. Nobody gets a link to it before that.
export async function saveChatVoice(ownerId: string, file: Buffer) {
  const { sound, type, seconds } = await inTurn(() => rebuildVoice(file));

  // the row comes before the file, so the database knows every file even if we stop halfway (ADR-0013)
  const { id, fileKey } = await lockAccount(ownerId, async (tx) => {
    const lately = await tx.chatVoice.count({ where: { ownerId, createdAt: { gt: new Date(Date.now() - hour) } } });
    if (lately >= voicesPerHour) throw new ApiError('too_many_requests');
    return tx.chatVoice.create({ data: { ownerId, seconds, fileKey: randomUUID() } });
  });

  await saveFile(sound, type, fileKey, patience);
  await prisma.chatVoice.update({ where: { id }, data: { ready: true } });
  return id;
}

export function deleteUnusedChatVoices() {
  const waiting = (before: Date) => ({ messageId: null, createdAt: { lt: before } });
  return deleteUnused({
    close: (before) => prisma.chatVoice.updateMany({ where: waiting(before), data: { ready: false } }),
    findClosed: (before) => prisma.chatVoice.findMany({ where: { ...waiting(before), ready: false }, select: { id: true, fileKey: true } }),
    forget: (id) => prisma.chatVoice.deleteMany({ where: { id } }),
  });
}
