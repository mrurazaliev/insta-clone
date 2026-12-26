'use client';

import { createContext, useContext } from 'react';

// What one feature does for another: they do not import each other, the layout joins them (plan 009, D12).
type BetweenFeatures = {
  // opens the choice of a chat for a post
  sendPost: (postId: string) => void;
};

const Context = createContext<BetweenFeatures>({ sendPost: () => {} });

export const BetweenFeaturesProvider = Context.Provider;
export const useBetweenFeatures = () => useContext(Context);
