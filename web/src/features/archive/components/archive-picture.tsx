'use client';

import { useState } from 'react';

export function ArchivePicture({
  src,
  alt,
  onOpen,
  renew,
  children,
}: {
  src: string;
  alt: string;
  onOpen: () => void;
  renew: () => PromiseLike<unknown>;
  children?: React.ReactNode;
}) {
  const [link, setLink] = useState<'first' | 'renewing' | 'renewed'>('first');
  const renewLink = async () => {
    if (link !== 'first') return;
    setLink('renewing');
    await renew();
    setLink('renewed');
  };

  return (
    <button type="button" onClick={onOpen} className="relative block aspect-square overflow-hidden bg-muted">
      {link !== 'renewing' && (
        // eslint-disable-next-line @next/next/no-img-element -- a private link that changes: Next.js cannot prepare it
        <img src={src} alt={alt} loading="lazy" onError={() => void renewLink()} className="size-full object-cover" />
      )}
      {children}
    </button>
  );
}
