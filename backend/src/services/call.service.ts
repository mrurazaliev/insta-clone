import { randomUUID } from 'node:crypto';
import { nextNumber } from '../lib/inChat.js';
import { lockAccount } from '../lib/lockAccount.js';
import { checkMayWrite } from '../lib/mayWrite.js';
import { ApiError } from '../middlewares/errors.js';
import { logger } from '../middlewares/logger.js';
import { prisma } from '../prisma.js';
import type { NewCall } from '../validation/call.schema.js';
import { findPeer, pairOf, toPerson } from './chat.service.js';

const ringsFor = 30_000;
// a tab that has not asked for so long is closed or has no internet
const silentFor = 15_000;
// both tabs still have to learn how it ended
const rememberedFor = 60_000;

type Person = Awaited<ReturnType<typeof findPeer>>;
type Call = {
  id: string;
  chatId: string;
  caller: Person;
  callee: Person;
  video: boolean;
  offer: string;
  answer: string | null;
  state: 'ringing' | 'answered' | 'ended';
  end?: 'missed' | 'declined' | 'over';
  startedAt: number;
  endedAt: number;
  // when each of them asked last; the callee is not in the call before the answer
  callerSeenAt: number;
  calleeSeenAt: number;
};

// Calls live here and not in the database (ADR-0018): the server is one program, and a restart ends them.
const calls = new Map<string, Call>();

const currentCallOf = (accountId: string) =>
  [...calls.values()].find(({ state, caller, callee }) => state !== 'ended' && (caller.id === accountId || callee.id === accountId));

// A stranger must not even learn that there is such a call (028-AC11).
function findCall(accountId: string, id: string) {
  const call = calls.get(id);
  if (!call || (call.caller.id !== accountId && call.callee.id !== accountId)) throw new ApiError('not_found');
  return call;
}

async function toCall({ id, caller, callee, video, state, end, offer, answer }: Call, viewerId: string) {
  const own = caller.id === viewerId;
  return { id, peer: await toPerson(own ? callee : caller), own, video, state, end, offer, answer };
}

export async function startCall(callerId: string, { username, video, offer }: NewCall) {
  const callee = await findPeer(callerId, username);
  const [chat, me] = await Promise.all([
    prisma.chat.findUnique({ where: { firstId_secondId: pairOf(callerId, callee.id) }, select: { id: true } }),
    prisma.account.findUniqueOrThrow({ where: { id: callerId }, select: { id: true, username: true, name: true, avatarKey: true } }),
  ]);
  if (!chat) throw new ApiError('not_found');
  await lockAccount(callerId, (tx) => checkMayWrite(tx, callerId, callee.id, chat.id));

  // nothing below waits, so of two calls at once one is always the first
  const mine = currentCallOf(callerId);
  if (mine?.state === 'ringing') {
    // they call each other: the one who was later gets the first call as an incoming one (D4)
    if (mine.caller.id === callee.id) return { call: await toCall(mine, callerId), isNew: false };
    // the answer to the same request was lost, and the person called again
    if (mine.callee.id === callee.id) close(mine, 'over');
  }
  if (currentCallOf(callerId) || currentCallOf(callee.id)) throw new ApiError('busy');

  const now = Date.now();
  const call: Call = {
    id: randomUUID(),
    chatId: chat.id,
    caller: me,
    callee,
    video,
    offer,
    answer: null,
    state: 'ringing',
    startedAt: now,
    endedAt: 0,
    callerSeenAt: now,
    calleeSeenAt: now,
  };
  calls.set(call.id, call);
  return { call: await toCall(call, callerId), isNew: true };
}

// The question itself is the sign that the tab is alive (D2).
export function readCall(accountId: string, id: string) {
  const call = findCall(accountId, id);
  if (call.caller.id === accountId) call.callerSeenAt = Date.now();
  else call.calleeSeenAt = Date.now();
  return toCall(call, accountId);
}

// The first answer wins, another tab learns that it was late (D5).
export function answerCall(accountId: string, id: string, answer: string) {
  const call = findCall(accountId, id);
  if (call.callee.id !== accountId) throw new ApiError('not_found');
  // the same request again: its answer was lost
  if (call.state === 'answered' && call.answer === answer) return;
  if (call.state !== 'ringing') throw new ApiError('call_over');

  call.state = 'answered';
  call.answer = answer;
  call.calleeSeenAt = Date.now();
}

// Declines, cancels or hangs up: it depends on who asks and when.
export async function endCall(accountId: string, id: string) {
  const call = findCall(accountId, id);
  if (call.state === 'answered') close(call, 'over');
  else if (call.state === 'ringing' && call.callee.id === accountId) close(call, 'declined');
  else if (call.state === 'ringing') await miss(call);
}

// The call that rings for this person, for the question that every visible tab asks (ADR-0016).
export async function readIncomingCall(accountId: string) {
  const call = currentCallOf(accountId);
  if (call?.state !== 'ringing' || call.callee.id !== accountId) return null;
  return { id: call.id, peer: await toPerson(call.caller), video: call.video };
}

// Once a second: ends what has rung too long and what a closed tab has left (D2).
export async function sweepCalls() {
  const now = Date.now();
  const missed: Call[] = [];
  for (const call of calls.values()) {
    const { state, startedAt, callerSeenAt, calleeSeenAt } = call;
    if (state === 'ended' && now - call.endedAt >= rememberedFor) calls.delete(call.id);
    if (state === 'ringing' && (now - startedAt >= ringsFor || now - callerSeenAt >= silentFor)) missed.push(call);
    if (state === 'answered' && now - Math.min(callerSeenAt, calleeSeenAt) >= silentFor) close(call, 'over');
  }
  await Promise.all(missed.map((call) => miss(call).catch((err) => logger.error(err, 'A missed call was not written'))));
}

function close(call: Call, end: NonNullable<Call['end']>) {
  call.state = 'ended';
  call.end = end;
  call.endedAt = Date.now();
}

// It is closed before the first wait, so nobody else can end it and write a second message (D3).
async function miss(call: Call) {
  close(call, 'missed');
  const { id, chatId, caller, video } = call;
  await lockAccount(caller.id, async (tx) => {
    const number = await nextNumber(tx, chatId);
    const createdAt = new Date();
    const kind = video ? 'missed_video_call' : 'missed_call';
    await tx.message.create({ data: { chatId, authorId: caller.id, requestId: id, kind, number, version: number, createdAt } });
    await tx.chat.update({ where: { id: chatId }, data: { lastAt: createdAt } });
  });
}
