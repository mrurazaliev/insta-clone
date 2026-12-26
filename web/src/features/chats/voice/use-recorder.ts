import { useEffect, useRef, useState } from 'react';
import { toBars } from './bars';

export type Voice = {
  file: Blob;
  link: string;
  seconds: number;
  bars: number[];
  // of the message it will become: sent again, it makes no second one (027-AC8)
  requestId: string;
  // once the server has the file
  id?: string;
};
export type VoiceProblem = 'denied' | 'missing' | 'unsupported' | 'short';

type State = { step: 'off'; problem?: VoiceProblem } | { step: 'asking' } | { step: 'recording'; seconds: number } | { step: 'ready'; voice: Voice };

const longest = 5 * 60;
// Opus is the lightest; a browser without it records in its own way (ADR-0017)
const formats = ['audio/webm;codecs=opus', 'audio/mp4'];

// Records one voice message. The microphone is on only while the step is «recording».
export function useRecorder() {
  const [state, setState] = useState<State>({ step: 'off' });
  // of the recording that goes on; `drop` turns the microphone off and forgets it
  const current = useRef<{ stop: () => void; drop: () => void }>(null);

  const link = state.step === 'ready' ? state.voice.link : undefined;
  useEffect(() => () => void (link && URL.revokeObjectURL(link)), [link]);
  useEffect(() => () => current.current?.drop(), []);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return setState({ step: 'off', problem: 'unsupported' });

    let isDropped = false;
    current.current = { stop: () => {}, drop: () => (isDropped = true) };
    setState({ step: 'asking' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const turnOff = () => stream.getTracks().forEach((track) => track.stop());
      // the person has left while the browser was asking
      if (isDropped) return turnOff();

      const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format));
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 });
      const pieces: Blob[] = [];
      const stop = () => recorder.state !== 'inactive' && recorder.stop();

      // a piece comes every second, on a hidden tab too, where a timer would be late
      recorder.ondataavailable = ({ data }) => {
        pieces.push(data);
        if (isDropped || recorder.state === 'inactive') return;
        setState({ step: 'recording', seconds: pieces.length });
        if (pieces.length >= longest) stop();
      };
      // comes by itself too, when the microphone was unplugged
      recorder.onstop = async () => {
        turnOff();
        if (isDropped) return;
        const voice = await toVoice(new Blob(pieces, { type: recorder.mimeType }));
        if (!isDropped) setState(voice ? { step: 'ready', voice } : { step: 'off', problem: 'short' });
      };
      current.current = {
        stop,
        drop: () => {
          isDropped = true;
          stop();
          turnOff();
        },
      };
      recorder.start(1000);
      setState({ step: 'recording', seconds: 0 });
    } catch (err) {
      if (!isDropped) setState({ step: 'off', problem: (err as Error).name === 'NotAllowedError' ? 'denied' : 'missing' });
    }
  };

  const stop = () => current.current?.stop();
  const drop = () => {
    current.current?.drop();
    setState({ step: 'off' });
  };
  // what has been recorded, or nothing after it was sent
  const setVoice = (voice?: Voice) => setState(voice ? { step: 'ready', voice } : { step: 'off' });

  return { state, start, stop, drop, setVoice };
}

// Nothing when it is shorter than a second.
async function toVoice(file: Blob): Promise<Voice | undefined> {
  try {
    const sound = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await file.arrayBuffer());
    if (sound.duration < 1) return;
    return {
      file,
      link: URL.createObjectURL(file),
      seconds: Math.floor(sound.duration),
      bars: toBars(sound.getChannelData(0)),
      requestId: crypto.randomUUID(),
    };
  } catch {
    // stopped before the first sound
  }
}
