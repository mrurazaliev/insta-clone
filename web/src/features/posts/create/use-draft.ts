import { useEffect, useReducer, useRef, useState } from 'react';
import { emptyDraft, reduceDraft, type Photo, type Problem } from './draft';
import { readPhoto } from './read-photo';

// The draft of the open window. It is gone when the window closes.
export function useDraft() {
  const [draft, dispatch] = useReducer(reduceDraft, emptyDraft);
  const [reading, setReading] = useState(false);
  // files chosen while others are still being read wait for their turn
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);
  const previews = useRef<string[]>([]);
  const closed = useRef(false);

  useEffect(() => {
    const made = previews.current;
    closed.current = false;
    return () => {
      closed.current = true;
      made.forEach((preview) => URL.revokeObjectURL(preview));
    };
  }, []);

  // one by one: a phone has no memory for several large photos at once
  const read = async (files: File[]) => {
    const photos: Photo[] = [];
    const problems: Problem[] = [];

    for (const file of files) {
      if (closed.current) return;
      const result = await readPhoto(file);
      if (typeof result === 'string') {
        problems.push({ file: file.name, reason: result });
      } else if (closed.current) {
        URL.revokeObjectURL(result.preview);
      } else {
        photos.push(result);
        previews.current.push(result.preview);
      }
    }
    dispatch({ type: 'added', photos, problems });
  };

  const addFiles = (files: File[]) => {
    if (files.length === 0) return;
    waiting.current += 1;
    setReading(true);
    queue.current = queue.current.then(async () => {
      await read(files);
      waiting.current -= 1;
      setReading(waiting.current > 0);
    });
  };

  return { draft, dispatch, addFiles, reading };
}
