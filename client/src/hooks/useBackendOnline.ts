import { useSyncExternalStore } from 'react';
import { isConnected, onConnectionStatus } from '@/services/wsService';
import { isTauri } from '@/utils/paths';

function subscribe(onChange: () => void) {
  if (isTauri()) return () => {};
  return onConnectionStatus(onChange);
}

function getOnline() {
  return isTauri() || isConnected();
}

export function useBackendOnline(): boolean {
  return useSyncExternalStore(subscribe, getOnline);
}
