import { useEffect, useEffectEvent, useRef, useState } from 'react';

export type CameraProblem = 'denied' | 'missing' | 'unsupported';
type State =
  | { step: 'asking' }
  | { step: 'on'; stream: MediaStream }
  | { step: 'taken'; file: File; link: string }
  | { step: 'off'; problem: CameraProblem };

const wanted = { width: { ideal: 1920 }, height: { ideal: 1080 } };

// The camera of a computer. It is on only while the step is «on»: it goes off with the photo and with the component.
export function useCamera() {
  const [state, setState] = useState<State>(() => (navigator.mediaDevices?.getUserMedia ? { step: 'asking' } : { step: 'off', problem: 'unsupported' }));
  // turns off what is on, or what the browser is still asking about
  const off = useRef(() => {});

  const link = state.step === 'taken' ? state.link : undefined;
  useEffect(() => () => void (link && URL.revokeObjectURL(link)), [link]);

  const open = async () => {
    let isDropped = false;
    off.current = () => (isDropped = true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: wanted });
      const stop = () => stream.getTracks().forEach((track) => track.stop());
      // the person has left while the browser was asking
      if (isDropped) return stop();
      off.current = stop;
      // comes only when the camera goes away by itself, not after `stop`
      stream.getVideoTracks()[0]!.onended = () => setState({ step: 'off', problem: 'missing' });
      setState({ step: 'on', stream });
    } catch (err) {
      if (!isDropped) setState({ step: 'off', problem: (err as Error).name === 'NotAllowedError' ? 'denied' : 'missing' });
    }
  };

  const begin = useEffectEvent(() => {
    if (state.step === 'asking') void open();
  });
  useEffect(() => {
    begin();
    return () => off.current();
  }, []);

  const take = (video: HTMLVideoElement) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [video.videoWidth, video.videoHeight];
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    off.current();
    canvas.toBlob(
      (photo) => photo && setState({ step: 'taken', file: new File([photo], 'photo.jpg', { type: photo.type }), link: URL.createObjectURL(photo) }),
      'image/jpeg',
      0.9,
    );
  };

  const again = () => {
    setState({ step: 'asking' });
    void open();
  };

  return { state, take, again };
}
