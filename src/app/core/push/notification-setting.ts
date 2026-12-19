/**
 * What the notification switch in the menu shows:
 * - unsupported:   browser can't do push (or the app is in mock/dev mode)
 * - needs-install: iPhone/iPad in Safari; push only works in the Home Screen app
 * - blocked:       the person said no; only the system settings can change that
 * - on / off
 */
export type NotificationSetting = 'unsupported' | 'needs-install' | 'blocked' | 'on' | 'off';

export interface DeviceFacts {
  /** Service worker running and a push key configured. */
  canPush: boolean;
  /** iOS Safari outside the Home Screen app (`navigator.standalone === false`). */
  isIosBrowserTab: boolean;
  permission: NotificationPermission | 'unavailable';
  isSubscribed: boolean;
}

export function notificationSetting(device: DeviceFacts): NotificationSetting {
  if (device.isIosBrowserTab) {
    return 'needs-install';
  }
  if (!device.canPush || device.permission === 'unavailable') {
    return 'unsupported';
  }
  if (device.permission === 'denied') {
    return 'blocked';
  }
  return device.isSubscribed && device.permission === 'granted' ? 'on' : 'off';
}
