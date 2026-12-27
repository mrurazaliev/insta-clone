import { useEffect, useState } from 'react';

export type CameraProblem = 'denied' | 'missing' | 'unsupported';
type State =
  | { step: 'asking' }
  | { step: 'on'; stream: MediaStream }
  | { step: 'taken'; file: File; link: string }
  | { step: 'off'; problem: CameraProblem };

const wanted = { width: { ideal: 1920 }, height: { ideal: 1080 } };
const canTake = () => !!navigator.mediaDevices?.getUserMedia;
const turnOff = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop());

// The camera of a computer. It is on only while the step is «on»: it goes off with the photo and with the component.
export function useCamera() {
  const [state, setState] = useState<State>(() => (canTake() ? { step: 'asking' } : { step: 'off', problem: 'unsupported' }));
  const { step } = state;
  const stream = step === 'on' ? state.stream : undefined;
  const link = step === 'taken' ? state.link : undefined;

  useEffect(() => {
    if (step !== 'asking') return;
    let isDropped = false;
    navigator.mediaDevices.getUserMedia({ video: wanted }).then(
      // the person may have left while the browser was asking
      (opened) => (isDropped ? turnOff(opened) : setState({ step: 'on', stream: opened })),
      (err: Error) => !isDropped && setState({ step: 'off', problem: err.name === 'NotAllowedError' ? 'denied' : 'missing' }),
    );
    return () => {
      isDropped = true;
    };
  }, [step]);

  useEffect(() => {
    if (!stream) return;
    // comes only when the camera goes away by itself, not after `stop`
    const onEnded = () => setState({ step: 'off', problem: 'missing' });
    const [track] = stream.getVideoTracks();
    track?.addEventListener('ended', onEnded);
    return () => {
      track?.removeEventListener('ended', onEnded);
      turnOff(stream);
    };
  }, [stream]);

  useEffect(() => () => void (link && URL.revokeObjectURL(link)), [link]);

  const take = (video: HTMLVideoElement) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [video.videoWidth, video.videoHeight];
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    canvas.toBlob(
      (photo) => photo && setState({ step: 'taken', file: new File([photo], 'photo.jpg', { type: photo.type }), link: URL.createObjectURL(photo) }),
      'image/jpeg',
      0.9,
    );
  };

  return { state, take, again: () => setState({ step: 'asking' }) };
}
