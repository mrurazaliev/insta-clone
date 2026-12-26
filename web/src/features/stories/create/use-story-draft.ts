import { useEffect, useReducer, useRef, useState } from 'react';
import { emptyDraft, reduceDraft, type ChosenFile } from './draft';
import { readFile } from './read-file';

function release({ preview, video }: ChosenFile) {
  URL.revokeObjectURL(preview);
  if (video) URL.revokeObjectURL(video.url);
}

// The draft of the open window. It is gone when the window closes.
export function useStoryDraft() {
  const [draft, dispatch] = useReducer(reduceDraft, emptyDraft);
  const [reading, setReading] = useState(false);
  // the number of the last choice of a file: only that one counts
  const last = useRef(0);
  const { chosen } = draft;

  useEffect(
    () => () => {
      if (chosen) release(chosen);
    },
    [chosen],
  );

  // the window was closed while a file was being read
  useEffect(
    () => () => {
      last.current += 1;
    },
    [],
  );

  // A Story has one file: of several the first is taken.
  const addFiles = async (files: File[]) => {
    const [file] = files;
    if (!file) return;
    const choice = ++last.current;

    setReading(true);
    const result = await readFile(file);
    if (choice !== last.current) {
      if (typeof result !== 'string') release(result);
      return;
    }
    setReading(false);

    const several = files.length > 1;
    if (typeof result === 'string') dispatch({ type: 'refused', problem: { file: file.name, reason: result }, several });
    else dispatch({ type: 'chosen', chosen: result, several });
  };

  return { draft, dispatch, addFiles, reading };
}
