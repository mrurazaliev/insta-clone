'use client';

import { useEffect } from 'react';
import { hearTabs } from '../tabs';

// While this tab is open, a switch in another tab sends it to Home.
export function AccountTabs() {
  useEffect(() => hearTabs(), []);
  return null;
}
