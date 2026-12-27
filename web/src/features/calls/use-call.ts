import { useEffect, useRef, useState } from 'react';
import { errorData } from '@/shared/api/api-error';
import { useChange } from '@/shared/api/use-change';
import type { CallPeer, IncomingCall } from '@/shared/lib/between-features';
import type { TextKey } from '@/shared/lib/i18n';
import { useAppDispatch } from '@/shared/store/hooks';
import { callsApi, useAnswerCallMutation, useLeaveCallMutation, useStartCallMutation, type Call } from './api';
import { canCall, createConnection } from './connection';

const second = 1000;
const connectsIn = 20 * second;
const returnsIn = 15 * second;

// what is on the screen
export type CallView = {
  stage: 'incoming' | 'calling' | 'connecting' | 'talking' | 'ended';
  peer: CallPeer;
  video: boolean;
  // why it has ended, or why it could not be answered
  text?: TextKey;
  error?: unknown;
  local?: MediaStream;
  remote?: MediaStream;
  // when the two were connected
  since?: number;
  isMuted?: boolean;
  isCameraOff?: boolean;
};

// one call from its beginning to its end
type Session = {
  id?: string;
  isOver?: boolean;
  isAnswering?: boolean;
  // one of the two has answered, and this tab is in the call
  isAnswered?: boolean;
  isConnected?: boolean;
  since?: number;
  // since when there is no connection that should be there, and what happens if it does not come
  apartSince?: number;
  timer?: ReturnType<typeof setTimeout>;
  local?: MediaStream;
  connection?: ReturnType<typeof createConnection>;
};

const endings = { missed: 'call.noAnswer', declined: 'call.declined', over: 'call.over' } as const;
const problemOf = (err: unknown) => ((err as Error).name === 'NotAllowedError' ? 'call.denied' : 'call.missing');

function free({ timer, local, connection }: Session) {
  clearTimeout(timer);
  connection?.close();
  local?.getTracks().forEach((track) => track.stop());
}

// The one call of this tab: it asks the server how it goes and holds the connection with the other browser.
export function useCall() {
  const [view, setView] = useState<CallView | null>(null);
  const current = useRef<Session>(null);
  // the news can still have the call that has just ended here
  const lastOver = useRef<string>(undefined);
  const dispatch = useAppDispatch();
  const [sendStart] = useStartCallMutation();
  const [sendAnswer] = useAnswerCallMutation();
  const [sendLeave] = useLeaveCallMutation();
  const { run, cancel, waking, state } = useChange();

  // the conversation ends with the tab, a call that rings in other tabs goes on
  useEffect(() => {
    const leave = () => {
      const session = current.current;
      if (!session) return;
      if (session.id && session.local) void sendLeave(session.id);
      session.isOver = true;
      free(session);
    };
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, [sendLeave]);

  const open = (session: Session, first: CallView) => {
    current.current = session;
    setView(first);
    return session;
  };
  const change = (session: Session, part: Partial<CallView>) => {
    if (!session.isOver) setView((last) => last && { ...last, ...part });
  };

  // Turns the microphone and the camera off. The window stays only when there is something to say.
  const end = (session: Session, reason?: { text?: TextKey; error?: unknown }) => {
    if (session.isOver) return;
    session.isOver = true;
    current.current = null;
    lastOver.current = session.id ?? lastOver.current;
    cancel();
    free(session);
    setView((last) => (last && reason ? { stage: 'ended', peer: last.peer, video: last.video, ...reason } : null));
  };

  // it is given some time to connect, or to come back
  const waitForConnection = (session: Session, patience: number, text: TextKey) => {
    change(session, { stage: 'connecting' });
    session.apartSince = Date.now();
    session.timer = setTimeout(() => {
      void sendLeave(session.id!);
      end(session, { text });
    }, patience);
  };

  const connect = (session: Session, local: MediaStream) => {
    change(session, { local });
    return (session.connection = createConnection(local, {
      onRemote: (remote) => change(session, { remote }),
      onConnected: () => {
        clearTimeout(session.timer);
        session.isConnected = true;
        session.apartSince = undefined;
        session.since ??= Date.now();
        change(session, { stage: 'talking', since: session.since });
      },
      onLost: () => {
        if (!session.isConnected) return;
        session.isConnected = false;
        waitForConnection(session, returnsIn, 'call.lost');
      },
    }));
  };

  // the browser may ask the person here
  const openMedia = async (session: Session, video: boolean) => {
    const local = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    session.local = local;
    if (session.isOver) free(session);
    return local;
  };

  const ask = (id: string) => dispatch(callsApi.endpoints.getCall.initiate(id, { forceRefetch: true, subscribe: false }));

  // Asks about the call until it is over. A question without an answer is asked again.
  const watch = async (session: Session) => {
    while (!session.isOver) {
      const { data, error } = await ask(session.id!);
      if (session.isOver) return;
      if (data || errorData(error).code === 'not_found') await follow(session, data);
      await new Promise((resolve) => setTimeout(resolve, session.isConnected ? 3 * second : second));
    }
  };

  const follow = async (session: Session, call?: Call) => {
    if (!call || call.state === 'ended') {
      // the person has not answered yet: the window just goes
      if (!session.local) return end(session);
      // the other browser has given up a moment earlier for the same reason
      const wasApart = !!session.apartSince && Date.now() - session.apartSince > 10 * second;
      if (wasApart) return end(session, { text: session.since ? 'call.lost' : 'call.blocked' });
      return end(session, { text: endings[call?.end ?? 'over'] });
    }
    if (call.state === 'ringing' || session.isAnswered || session.isAnswering) return;
    // answered in another tab
    if (!call.own) return end(session);

    session.isAnswered = true;
    waitForConnection(session, connectsIn, 'call.blocked');
    await session.connection!.accept(call.answer!).catch(() => {});
  };

  const notice = ({ id, peer, video }: IncomingCall) => {
    const session = current.current;
    if (id === session?.id || id === lastOver.current) return;
    // my own call is on its way to the server, which decides between the two
    if (session && !session.id) return;
    // the server rings only for those who are free: the call of this tab is over, it has not heard of it yet
    if (session) end(session);
    void watch(open({ id }, { stage: 'incoming', peer, video }));
  };

  const start = async (peer: CallPeer, video: boolean) => {
    if (current.current) return;
    const session = open({}, { stage: 'calling', peer, video });
    if (!canCall()) return end(session, { text: 'call.unsupported' });

    let local: MediaStream;
    try {
      local = await openMedia(session, video);
    } catch (err) {
      return end(session, { text: problemOf(err) });
    }
    if (session.isOver) return;

    const result = await run(async () => {
      try {
        const offer = await connect(session, local).offer();
        // changed their mind meanwhile
        if (session.isOver) return {};
        const made = await sendStart({ username: peer.username, video, offer });
        if (made.data?.own && session.isOver) void sendLeave(made.data.id);
        return made;
      } catch (error) {
        return { error };
      }
    });
    if (session.isOver) return;
    if (!result?.data) return end(session, errorData(result?.error).code === 'busy' ? { text: 'call.busy' } : { error: result?.error ?? {} });

    // both called each other, and the other was the first
    if (!result.data.own) {
      end(session);
      return notice(result.data);
    }
    session.id = result.data.id;
    void watch(session);
  };

  const answer = async () => {
    const session = current.current;
    if (!session || session.isAnswering || !view) return;
    change(session, { text: undefined, error: undefined });
    if (!canCall()) return change(session, { text: 'call.unsupported' });

    session.isAnswering = true;
    let local: MediaStream;
    try {
      local = await openMedia(session, view.video);
    } catch (err) {
      session.isAnswering = false;
      return change(session, { text: problemOf(err) });
    }
    if (session.isOver) return;

    const result = await run(async () => {
      try {
        const { data, error } = await ask(session.id!);
        if (!data) return { error };
        return await sendAnswer({ id: data.id, answer: await connect(session, local).answer(data.offer) });
      } catch (error) {
        return { error };
      }
    });
    if (session.isOver) return;
    session.isAnswering = false;

    if (result && !result.error) {
      session.isAnswered = true;
      if (!session.isConnected) waitForConnection(session, connectsIn, 'call.blocked');
      return;
    }
    if (['call_over', 'not_found'].includes(errorData(result?.error).code ?? '')) return end(session, { text: 'call.over' });
    // it still rings and can be answered once more
    free(session);
    session.local = session.connection = undefined;
    change(session, { local: undefined, remote: undefined, error: result?.error ?? {} });
  };

  // declines, cancels or hangs up; closes the window of a call that has ended
  const leave = () => {
    const session = current.current;
    if (!session) return setView(null);
    if (session.id) void sendLeave(session.id);
    end(session);
  };

  const turn = (kind: 'audio' | 'video', isOff: boolean) => {
    const session = current.current;
    if (!session?.local) return;
    for (const track of session.local.getTracks()) if (track.kind === kind) track.enabled = !isOff;
    change(session, kind === 'audio' ? { isMuted: isOff } : { isCameraOff: isOff });
  };

  return { view, start, notice, answer, leave, turn, waking, isSending: state !== 'idle' };
}
