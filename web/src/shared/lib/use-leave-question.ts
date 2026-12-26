import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useLeaveWarning } from './use-leave-warning';

// the question of the page that holds something unsent now
let question: ((go: () => void) => void) | null = null;

// For what leaves the page not by a link.
export const askToLeave = (go: () => void) => (question ? question(go) : go());

const isOurStep = (state: unknown) => !!(state as { unsent?: boolean } | null)?.unsent;

// Asks before a page is left while it holds something unsent (plan 009, D14). «Back» first leads to a step of our own
// in the history; a click on a link is caught before the router hears it. Windows above the page have steps of their own,
// so ours has a mark: coming back to it means that a window was closed, and there is nothing to ask.
// What stands in a window of its own does not hold the page: only `ask` is for it, and the closing of the tab.
export function useLeaveQuestion(unsent: boolean, { holdsPage }: { holdsPage: boolean }) {
  const router = useRouter();
  const step = useRef<'none' | 'in' | 'leaving'>('none');
  // where the person agreed to go
  const agreed = useRef<() => void>(null);
  const [wantsTo, setWantsTo] = useState<{ go: () => void } | null>(null);
  // it was sent while the question was open
  if (!unsent && wantsTo) setWantsTo(null);

  useLeaveWarning(unsent);

  const enter = () => {
    step.current = 'in';
    window.history.pushState({ unsent: true }, '');
  };

  const keepStep = useEffectEvent(() => {
    if (!holdsPage) return;
    if (unsent && step.current === 'none') enter();
    // below an open window it waits until the window is closed
    if (!unsent && step.current === 'in' && isOurStep(window.history.state)) {
      step.current = 'leaving';
      window.history.back();
    }
  });

  const onPopState = useEffectEvent((event: PopStateEvent) => {
    if (step.current === 'leaving') {
      step.current = 'none';
      const go = agreed.current;
      agreed.current = null;
      // the router hears about this step first
      if (go) setTimeout(go);
      else keepStep();
    } else if (isOurStep(event.state)) {
      step.current = 'in';
      keepStep();
    } else if (step.current === 'in') {
      step.current = 'none';
      if (!unsent) return;
      enter();
      setWantsTo({ go: () => window.history.back() });
    }
  });

  const onClick = useEffectEvent((event: MouseEvent) => {
    if (!unsent || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target === '_blank' || link.origin !== window.location.origin) return;
    event.preventDefault();
    event.stopPropagation();
    setWantsTo({ go: () => router.push(link.pathname + link.search + link.hash) });
  });

  const ask = (go: () => void) => (unsent ? setWantsTo({ go }) : go());
  const askNow = useEffectEvent(ask);

  useEffect(() => {
    if (!holdsPage) return;
    const asks = (go: () => void) => askNow(go);
    question = asks;
    // the page was reloaded on our step
    if (isOurStep(window.history.state)) step.current = 'in';
    const popped = (event: PopStateEvent) => onPopState(event);
    const clicked = (event: MouseEvent) => onClick(event);
    window.addEventListener('popstate', popped);
    window.addEventListener('click', clicked, { capture: true });
    return () => {
      if (question === asks) question = null;
      window.removeEventListener('popstate', popped);
      window.removeEventListener('click', clicked, { capture: true });
    };
  }, [holdsPage]);

  useEffect(() => keepStep(), [unsent]);

  return {
    ask,
    isAsking: wantsTo !== null,
    stay: () => setWantsTo(null),
    // The caller throws away what is unsent right after this; then our step goes, and the person after it.
    leave: () => {
      if (!holdsPage) return wantsTo?.go();
      agreed.current = wantsTo?.go ?? null;
    },
  };
}
