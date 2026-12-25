'use client';

import { createContext, useContext, useRef, useState } from 'react';
import { useBackGuard } from '@/shared/lib/use-back-guard';
import { useAppDispatch } from '@/shared/store/hooks';
import { showOwnRing, type Story } from '../api';
import { StoryWindow, type StoryWindowHandle } from './story-window';

const OpenWindow = createContext(() => {});

// Opens the window of a new Story.
export const useOpenStoryWindow = () => useContext(OpenWindow);

// The window of a new Story. It stands above the pages: a row that is asked for again must not close it.
export function CreateStoryProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const [isOpen, setIsOpen] = useState(false);
  const handle = useRef<StoryWindowHandle>(null);
  const { enter, leave } = useBackGuard(() => {
    const mayClose = handle.current?.tryClose() ?? true;
    if (mayClose) setIsOpen(false);
    return mayClose;
  });

  const open = () => {
    enter();
    setIsOpen(true);
  };

  const close = () => {
    setIsOpen(false);
    void leave();
  };

  const onPublished = (story?: Story) => {
    if (story) dispatch(showOwnRing());
    close();
  };

  return (
    <OpenWindow value={open}>
      {children}
      {isOpen && <StoryWindow ref={handle} onClose={close} onPublished={onPublished} />}
    </OpenWindow>
  );
}
