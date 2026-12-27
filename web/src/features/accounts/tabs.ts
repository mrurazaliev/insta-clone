import { openPage } from '@/shared/lib/open-page';

const channelName = 'accounts';

// The other tabs of this browser leave the previous account and open Home.
export function tellTabs() {
  const channel = new BroadcastChannel(channelName);
  channel.postMessage('home');
  channel.close();
}

export function hearTabs() {
  const channel = new BroadcastChannel(channelName);
  channel.onmessage = () => openPage('/');
  return () => channel.close();
}
