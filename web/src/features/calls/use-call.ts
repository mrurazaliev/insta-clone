'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { accountApi } from '@/shared/api/account-api';
import { errorData } from '@/shared/api/api-error';
import type { CallPeer, RingingCall } from '@/shared/lib/between-features';
import type { TextKey } from '@/shared/lib/i18n';
import { useAppDispatch } from '@/shared/store/hooks';
import { callsApi, type Call } from './api';
import { CallProblem, openConnection, type Connection } from './connection';

// a little longer than it rings on the server: only for when the server cannot be asked
const ringsFor = 35_000;
const connectsIn = 20_000;
const returnsIn = 15_000;

// The call this person makes or has answered. `note` says how it ended.
export type Talk = {
  peer: CallPeer;
  video: boolean;
  stage: 'preparing' | 'calling' | 'connecting' | 'talking' | 'over';
  note?: TextKey;
  since?: number;
  mic: boolean;
  camera: boolean;
  local?: MediaStream;
  remote?: MediaStream;
};

// `busy`: «Answer» was pressed; `note` says why it did not work.
export type Incoming = RingingCall & { busy: boolean; note?: TextKey };

type State = { talk: Talk | null; incoming: Incoming | null };
const nothing: State = { talk: null, incoming: null };

const texts: Record<string, TextKey | undefined> = {
  connection_lost: 'error.connectionLost',
  too_many_requests: 'error.tooManyRequests',
  reply_awaited: 'chat.replyAwaited',
  busy: 'call.busy',
  call_over: 'call.over',
};
const reasonOf = (error: unknown): TextKey =>
  error instanceof CallProblem ? error.text : (texts[errorData(error).code ?? ''] ?? 'call.failed');

const ends = { missed: 'call.noAnswer', declined: 'call.declined', over: 'call.over' } as const;

const sleep = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

// One person has one call at a time. It lives outside of React: most of what happens to it comes from
// the browser and the server, not from the screen.
class CallControl {
  private state = nothing;
  private listeners = new Set<() => void>();
  private id: string | null = null;
  private connection: Connection | null = null;
  // what was begun before the last change of it is out of date
  private attempt = 0;
  private stopWaking = () => {};
  // something has to happen in time, or the call ends with this text
  private wait: { until: number; text: TextKey; timer: ReturnType<typeof setTimeout> } | null = null;
  // an answer about news that was late must not bring a call back
  private finished = new Set<string>();

  constructor(private dispatch: ReturnType<typeof useAppDispatch>) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  read = () => this.state;

  private set(change: Partial<State>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
  private setTalk(change: Partial<Talk>) {
    if (this.state.talk) this.set({ talk: { ...this.state.talk, ...change } });
  }

  start = async (peer: CallPeer, video: boolean) => {
    if (this.inTalk() || this.state.incoming) return;
    this.clean();
    const { attempt } = this;
    this.set({ talk: { peer, video, stage: 'preparing', mic: true, camera: true } });

    try {
      const connection = await this.prepare(attempt, video);
      if (!connection) return;
      const offer = await connection.offer();
      if (attempt !== this.attempt) return;
      const call = await this.dispatch(callsApi.endpoints.startCall.initiate({ username: peer.username, video, offer })).unwrap();
      if (attempt !== this.attempt) {
        // they have changed their mind while it was being sent
        if (call.own) this.tellEnd(call.id);
        return;
      }
      if (!call.own) {
        // the other one was calling at the same moment, and was the first
        this.clean();
        this.set({ talk: null });
        return this.notice(call);
      }
      this.id = call.id;
      this.setTalk({ stage: 'calling', peer: call.peer });
      this.waitFor(ringsFor, 'call.noAnswer');
      void this.follow(attempt, call.id);
    } catch (error) {
      if (attempt === this.attempt) this.finish(reasonOf(error));
    }
  };

  // A call that rings for this person, from the answer with the news.
  notice = (call: RingingCall) => {
    if (this.inTalk() || this.state.incoming?.id === call.id || this.finished.has(call.id)) return;
    const { id, peer, video } = call;
    this.clean();
    this.set({ talk: null, incoming: { id, peer, video, busy: false } });
    void this.watch(id);
  };

  answer = async () => {
    const { incoming } = this.state;
    if (!incoming || incoming.busy) return;
    const { id, video, peer } = incoming;
    const { attempt } = this;
    this.set({ incoming: { ...incoming, busy: true, note: undefined } });

    try {
      const connection = await this.prepare(attempt, video);
      if (!connection) return;
      const { data: call, error } = await this.ask(id);
      if (attempt !== this.attempt) return;
      if (errorData(error).code === 'not_found' || (call && call.state !== 'ringing')) throw new CallProblem('call.over');
      if (!call) throw navigator.onLine ? error : new CallProblem('error.connectionLost');
      const answer = await connection.answer(call.offer);
      if (attempt !== this.attempt) return;
      await this.dispatch(callsApi.endpoints.answerCall.initiate({ id, answer })).unwrap();
      if (attempt !== this.attempt) return;

      this.id = id;
      const { local, remote } = connection;
      this.set({ incoming: null, talk: { peer, video, stage: 'connecting', mic: true, camera: true, local, remote } });
      this.waitFor(connectsIn, 'call.blocked');
      // it may have connected before the server said that the answer arrived
      this.connectionChanged();
      void this.follow(attempt, id);
    } catch (error) {
      if (attempt !== this.attempt) return;
      const note = reasonOf(error);
      this.connection?.close();
      this.connection = null;
      if (note === 'call.over') {
        this.set({ incoming: null, talk: { peer, video, stage: 'over', note, mic: true, camera: true } });
        this.finished.add(id);
      } else {
        // it still rings: the cause can be put right
        this.set({ incoming: { ...incoming, busy: false, note } });
      }
    }
  };

  decline = () => {
    const { incoming } = this.state;
    if (!incoming) return;
    this.tellEnd(incoming.id);
    this.clean();
    this.set({ incoming: null });
  };

  // Hangs up, cancels, or closes the window with the last words.
  leave = () => {
    if (this.id) this.tellEnd(this.id);
    this.clean();
    this.set({ talk: null });
  };

  turn = (device: 'mic' | 'camera') => {
    const { talk } = this.state;
    if (!talk || !this.connection) return;
    const isOn = !talk[device];
    this.connection.turn(device === 'mic' ? 'audio' : 'video', isOn);
    this.setTalk({ [device]: isOn });
  };

  // The tab is being closed. A call that rings here may still be answered in another one.
  close = () => {
    if (this.id) this.tellEnd(this.id);
    this.clean();
    this.set(nothing);
  };

  private inTalk = () => this.state.talk !== null && this.state.talk.stage !== 'over';

  // The server first: a microphone must not be on while it wakes up. Nothing comes back when it is too late.
  private async prepare(attempt: number, video: boolean) {
    const waking = this.dispatch(accountApi.endpoints.wake.initiate());
    this.stopWaking = () => waking.abort();
    const { error } = await waking;
    if (attempt !== this.attempt) return;
    if (error) throw error;

    const connection = await openConnection(video, () => this.connectionChanged());
    if (attempt !== this.attempt) {
      connection.close();
      return;
    }
    this.connection = connection;
    this.setTalk({ local: connection.local, remote: connection.remote });
    return connection;
  }

  private ask = (id: string) => this.dispatch(callsApi.endpoints.getCall.initiate(id, { forceRefetch: true, subscribe: false }));

  private tellEnd(id: string) {
    this.finished.add(id);
    void this.dispatch(callsApi.endpoints.endCall.initiate(id));
  }

  // Asks about one's own call until it ends, on a hidden tab too. The questions also tell the server that the tab is alive.
  private async follow(attempt: number, id: string) {
    while (attempt === this.attempt) {
      const { data, error } = await this.ask(id);
      if (attempt !== this.attempt) return;
      if (data) await this.learn(attempt, data);
      // the server was started again: it has forgotten the call, but two who are connected do not need it
      else if (errorData(error).code === 'not_found' && !this.state.talk?.since) this.finish('call.over');
      await sleep(this.state.talk?.stage === 'talking' ? 3000 : 1000);
    }
  }

  private async learn(attempt: number, { state, end = 'over', answer }: Call) {
    if (state === 'ended') {
      // the other side gives up a moment earlier for the same reason
      const isSameReason = end === 'over' && this.wait && this.wait.until - Date.now() < 5000;
      return this.finish(isSameReason ? this.wait!.text : ends[end]);
    }
    if (state !== 'answered' || answer === null || this.state.talk?.stage !== 'calling') return;

    this.setTalk({ stage: 'connecting' });
    this.waitFor(connectsIn, 'call.blocked');
    try {
      await this.connection?.accept(answer);
    } catch {
      // a description that cannot be used is a connection that never comes
      if (attempt === this.attempt) this.giveUp('call.blocked');
    }
  }

  // Watches a call that rings here: it may be answered in another tab, or be over.
  private async watch(id: string) {
    const until = Date.now() + ringsFor;
    while (this.state.incoming?.id === id) {
      await sleep(1000);
      if (this.state.incoming?.id !== id || this.state.incoming.busy) continue;
      const { data, error } = await this.ask(id);
      const { incoming } = this.state;
      if (incoming?.id !== id || incoming.busy) continue;
      const isOver = data ? data.state !== 'ringing' : errorData(error).code === 'not_found';
      if (!isOver && Date.now() < until) continue;
      this.finished.add(id);
      this.set({ incoming: null });
    }
  }

  private connectionChanged() {
    const { talk } = this.state;
    const state = this.connection?.state();
    if (!talk || !state) return;

    if (state === 'connected') {
      this.stopWaiting();
      this.setTalk({ stage: 'talking', since: talk.since ?? Date.now() });
    } else if (talk.stage === 'talking' && !this.wait && ['disconnected', 'failed'].includes(state)) {
      this.waitFor(returnsIn, 'call.lost');
    }
  }

  private waitFor(time: number, text: TextKey) {
    this.stopWaiting();
    this.wait = { until: Date.now() + time, text, timer: setTimeout(() => this.giveUp(text), time) };
  }
  private stopWaiting() {
    if (this.wait) clearTimeout(this.wait.timer);
    this.wait = null;
  }

  private giveUp(text: TextKey) {
    if (this.id) this.tellEnd(this.id);
    this.finish(text);
  }

  private finish(note: TextKey) {
    this.clean();
    this.setTalk({ stage: 'over', note, local: undefined, remote: undefined });
  }

  // Everything that was going on stops, the microphone and the camera too.
  private clean() {
    this.attempt++;
    this.stopWaking();
    this.stopWaiting();
    this.connection?.close();
    this.connection = null;
    if (this.id) this.finished.add(this.id);
    this.id = null;
  }
}

export function useCall() {
  const dispatch = useAppDispatch();
  const [control] = useState(() => new CallControl(dispatch));
  const state = useSyncExternalStore(control.subscribe, control.read, () => nothing);

  useEffect(() => {
    window.addEventListener('pagehide', control.close);
    return () => {
      window.removeEventListener('pagehide', control.close);
      control.close();
    };
  }, [control]);

  return { ...state, control };
}

export type CallActions = ReturnType<typeof useCall>['control'];
