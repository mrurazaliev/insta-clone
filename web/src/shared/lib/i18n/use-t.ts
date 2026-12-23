'use client';

import { dictionaries, type TextKey } from '.';

export function useT() {
  return (key: TextKey) => dictionaries.en[key];
}
