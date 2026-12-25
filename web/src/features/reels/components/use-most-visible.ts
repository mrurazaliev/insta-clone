import { useEffect, useState, type RefObject } from 'react';

// the videos of a page: how much of each is seen, and whom to tell that it is the best one
const watched = new Map<Element, { share: number; tell: (isBest: boolean) => void }>();
// less than this is not worth downloading a video for
const enough = 0.25;
let observer: IntersectionObserver | undefined;

function choose() {
  const shares = [...watched.values()].map(({ share }) => share);
  const most = Math.max(...shares);
  const best = most >= enough ? shares.indexOf(most) : -1;
  [...watched.values()].forEach(({ tell }, index) => tell(index === best));
}

const getObserver = () =>
  (observer ??= new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        const video = watched.get(target);
        if (video) video.share = intersectionRatio;
      }
      choose();
    },
    { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
  ));

// True for the one element, among all that use this, that is seen best of all.
export function useMostVisible(element: RefObject<HTMLElement | null>) {
  const [isBest, setIsBest] = useState(false);

  useEffect(() => {
    const target = element.current!;
    watched.set(target, { share: 0, tell: setIsBest });
    getObserver().observe(target);
    return () => {
      watched.delete(target);
      getObserver().unobserve(target);
      choose();
    };
  }, [element]);

  return isBest;
}
