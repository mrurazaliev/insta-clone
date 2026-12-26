import { randomUUID } from 'node:crypto';
import { nextNumber } from '../lib/inChat.js';
import { checkMayWrite } from '../lib/mayWrite.js';
import { ApiError } from '../middlewares/errors.js';
import { logger } from '../middlewares/logger.js';
import { prisma } from '../prisma.js';
import type { NewCall } from '../validation/call.schema.js';
import { findPeer, pairOf, toPerson } from './chat.service.js';

const second = 1000;
const ringsFor = 30 * second;
// a tab asks about its call at least every 3 seconds
const silence = 15 * second;
// both tabs learn in this time how it ended
const remembered = 60 * second;

type End = 'missed' | 'declined' | 'over';
// `seenAt` is when a tab of this person has asked last
type Side = { id: string; seenAt: number };
type Call = {
  id: string;
  chatId: string;
  caller: Side;
  callee: Side;
  video: boolean;
  offer: string;
  answer: string | null;
  startedAt: number;
  end?: End;
  endedAt?: number;
};

// Calls live here and not in the database (ADR-0018).
const calls = new Map<string, Call>();

const isRinging = (call: Call) => !call.end && call.answer === null;
const isIn = (call: Call, accountId: string) => call.caller.id === accountId || call.callee.id === accountId;
const isBusy = (accountId: string) => [...calls.values()].some((call) => !call.end && isIn(call, accountId));
const ringing = (calleeId: string, callerId?: string) =>
  [...calls.values()].find((call) => isRinging(call) && call.callee.id === calleeId && (!callerId || call.caller.id === callerId));

const findPerson = async (id: string) =>
  toPerson(await prisma.account.findUniqueOrThrow({ where: { id }, select: { username: true, name: true, avatarKey: true } }));

async function toCall(call: Call, viewerId: string) {
  const own = call.caller.id === viewerId;
  const { id, video, offer, answer, end } = call;
  const state = end ? 'ended' : answer === null ? 'ringing' : 'answered';
  return { id, own, video, offer, answer, state, end, peer: await findPerson(own ? call.callee.id : call.caller.id) };
}

// Only the two people of a call learn that it exists.
function findCall(accountId: string, id: string) {
  const call = calls.get(id);
  if (!call || !isIn(call, accountId)) throw new ApiError('not_found');
  return call;
}

export async function startCall(callerId: string, { username, video, offer }: NewCall) {
  const { id: calleeId } = await findPeer(callerId, username);
  const chat = await prisma.chat.findUnique({ where: { firstId_secondId: pairOf(callerId, calleeId) }, select: { id: true } });
  if (!chat) throw new ApiError('not_found');
  await prisma.$transaction((tx) => checkMayWrite(tx, callerId, calleeId, chat.id));

  // nothing waits from here on, so two calls cannot start at the same moment
  // both called each other: the second gets the call of the first
  const theirs = ringing(callerId, calleeId);
  if (theirs) return toCall(theirs, callerId);
  if (isBusy(callerId) || isBusy(calleeId)) throw new ApiError('busy');

  const now = Date.now();
  const call: Call = {
    id: randomUUID(),
    chatId: chat.id,
    caller: { id: callerId, seenAt: now },
    callee: { id: calleeId, seenAt: now },
    video,
    offer,
    answer: null,
    startedAt: now,
  };
  calls.set(call.id, call);
  return toCall(call, callerId);
}

export async function readCall(accountId: string, id: string) {
  const call = findCall(accountId, id);
  (call.caller.id === accountId ? call.caller : call.callee).seenAt = Date.now();
  return toCall(call, accountId);
}

// The first tab that answers takes the call.
export function answerCall(accountId: string, id: string, answer: string) {
  const call = findCall(accountId, id);
  if (call.callee.id !== accountId || !isRinging(call)) throw new ApiError('call_over');
  call.answer = answer;
  call.callee.seenAt = Date.now();
}

// Declines, cancels or hangs up: it depends on who asks and when.
export async function leaveCall(accountId: string, id: string) {
  const call = findCall(accountId, id);
  if (isRinging(call)) await endCall(call, call.callee.id === accountId ? 'declined' : 'missed');
  else await endCall(call, 'over');
}

// The call that rings for this person now, for the news.
export async function readRinging(accountId: string) {
  const call = ringing(accountId);
  return call ? { id: call.id, video: call.video, peer: await findPerson(call.caller.id) } : null;
}

// Every second: ends the calls that nobody answers and those whose tab is gone, and forgets the old ones.
export async function sweepCalls() {
  const now = Date.now();
  const isSilent = ({ seenAt }: Side) => now - seenAt >= silence;

  for (const call of calls.values()) {
    if (call.endedAt) {
      if (now - call.endedAt >= remembered) calls.delete(call.id);
    } else if (isRinging(call)) {
      if (now - call.startedAt >= ringsFor || isSilent(call.caller)) await endCall(call, 'missed');
    } else if (isSilent(call.caller) || isSilent(call.callee)) await endCall(call, 'over');
  }
}

async function endCall(call: Call, end: End) {
  if (call.end) return;
  call.end = end;
  call.endedAt = Date.now();
  if (end === 'missed') await writeMissed(call).catch((err) => logger.error(err, 'A missed call was not written'));
}

function writeMissed({ id, chatId, caller, video }: Call) {
  return prisma.$transaction(async (tx) => {
    const number = await nextNumber(tx, chatId);
    const createdAt = new Date();
    const kind = video ? 'missed_video_call' : 'missed_call';
    await tx.message.create({ data: { chatId, authorId: caller.id, requestId: id, kind, number, version: number, createdAt } });
    await tx.chat.update({ where: { id: chatId }, data: { lastAt: createdAt } });
  });
}
