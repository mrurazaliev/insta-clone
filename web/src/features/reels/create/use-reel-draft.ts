import { useEffect, useRef, useState } from 'react';
import type { FileProblem } from '@/features/stories/create/draft';
import type { ChosenReel } from './read-reel';

// the library that opens videos is large: it is loaded only when a video was chosen (ADR-0014)
const loadReader = () => import('./read-reel');

type Cover = { image: Blob; url: string };

const makeCover = (image: Blob): Cover => ({ image, url: URL.createObjectURL(image) });

async function open(file: File): Promise<ChosenReel | FileProblem> {
  try {
    return await (await loadReader()).readReel(file);
  } catch {
    return 'broken';
  }
}

// The draft of the open window: the video, its cover, the sound and the caption. It is gone when the window closes.
export function useReelDraft() {
  const [chosen, setChosen] = useState<ChosenReel>();
  const [cover, setCover] = useState<Cover>();
  // where the slider of the cover stands, in seconds
  const [coverAt, setCoverAt] = useState(0);
  const [withSound, setWithSound] = useState(true);
  const [caption, setCaption] = useState('');
  const [isAi, setIsAi] = useState(false);
  // about the last choice of a file
  const [problem, setProblem] = useState<{ file: string; reason: FileProblem }>();
  const [several, setSeveral] = useState(false);
  const [reading, setReading] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  // the number of the last choice of a file: only that one counts
  const last = useRef(0);
  // the video that is in the window now
  const current = useRef<ChosenReel>(undefined);
  // the frame that is wanted while another one is being drawn
  const wanted = useRef<number>(undefined);

  useEffect(() => () => void (chosen && URL.revokeObjectURL(chosen.url)), [chosen]);
  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.url)), [cover]);
  // the window was closed while a file was being read or a frame was being drawn
  useEffect(
    () => () => {
      last.current += 1;
      current.current = undefined;
    },
    [],
  );

  // A Reel has one video: of several files the first is taken. One that does not suit changes nothing in the window.
  const addFiles = async (files: File[]) => {
    const [file] = files;
    if (!file) return;
    const choice = ++last.current;

    setReading(true);
    const result = await open(file);
    if (choice !== last.current) {
      if (typeof result !== 'string') URL.revokeObjectURL(result.url);
      return;
    }
    setReading(false);
    setSeveral(files.length > 1);
    if (typeof result === 'string') return setProblem({ file: file.name, reason: result });

    current.current = result;
    wanted.current = undefined;
    setProblem(undefined);
    setChosen(result);
    setCover(makeCover(result.cover));
    setCoverAt(0);
    setIsDrawing(false);
  };

  // A slider gives many moments a second: one frame is drawn at a time, the ones passed meanwhile are left out.
  const moveCover = async (at: number) => {
    if (!chosen) return;
    setCoverAt(at);
    const isBusy = wanted.current !== undefined;
    wanted.current = at;
    if (isBusy) return;

    setIsDrawing(true);
    const { drawFrame } = await loadReader();
    for (let drawn: number | undefined; drawn !== wanted.current; ) {
      drawn = wanted.current!;
      // a frame that cannot be drawn leaves the one before it
      const image = await drawFrame(chosen.file, drawn).catch(() => undefined);
      // another file was chosen, or the window was closed
      if (current.current !== chosen) return;
      if (image) setCover(makeCover(image));
    }
    wanted.current = undefined;
    setIsDrawing(false);
  };

  return {
    chosen,
    cover,
    coverAt,
    moveCover,
    isDrawing,
    withSound,
    setWithSound,
    caption,
    setCaption,
    isAi,
    setIsAi,
    problem,
    several,
    addFiles,
    reading,
  };
}

export type ReelDraft = ReturnType<typeof useReelDraft>;
