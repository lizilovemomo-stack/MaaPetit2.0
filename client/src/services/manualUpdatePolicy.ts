import { loggers } from '@/utils/logger';

// Discard metadata only. Paths stored by older versions are never read or used.
export function discardLegacyUpdateState(storage?: Pick<Storage, 'removeItem'>): void {
  try {
    const target = storage ?? window.localStorage;
    target.removeItem('mxu-pending-update');
    target.removeItem('mxu-update-complete');
  } catch (error) {
    loggers.app.warn('无法清除旧版本更新标记', error);
  }
}
