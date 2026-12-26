import { useEffect, useRef, useState } from 'react';

type Step = { comments?: string; unsent?: boolean } | null;

// The Reel whose comments are open. They are a step in the history, so «Back» closes them and not the page.
// The step has a mark: the field for a comment puts a step of its own above it while its text is not sent, and coming
// back from there closes nothing, the field asks first (use-leave-question.ts).
export function useCommentsStep() {
  const [openId, setOpenId] = useState<string>();
  // pressed twice, the cross goes back once
  const isLeaving = useRef(false);

  useEffect(() => {
    const onPopState = ({ state }: PopStateEvent) => {
      isLeaving.current = false;
      if (!(state as Step)?.unsent) setOpenId((state as Step)?.comments);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const open = (id: string) => {
    window.history.pushState({ comments: id } satisfies Step, '');
    setOpenId(id);
  };

  const close = () => {
    if (isLeaving.current) return;
    isLeaving.current = true;
    window.history.back();
  };

  return { openId, open, close };
}
