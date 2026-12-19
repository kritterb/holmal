import { DeviceFacts, notificationSetting } from './notification-setting';

const device = (facts: Partial<DeviceFacts>): DeviceFacts => ({
  canPush: true,
  isIosBrowserTab: false,
  permission: 'default',
  isSubscribed: false,
  ...facts,
});

describe('notificationSetting', () => {
  it('is off until turned on', () => {
    expect(notificationSetting(device({}))).toBe('off');
  });

  it('is on when subscribed with permission', () => {
    expect(notificationSetting(device({ permission: 'granted', isSubscribed: true }))).toBe('on');
  });

  it('asks iPhone users in Safari to install the app first', () => {
    expect(notificationSetting(device({ isIosBrowserTab: true, canPush: false }))).toBe(
      'needs-install',
    );
  });

  it('explains when the permission was denied', () => {
    expect(notificationSetting(device({ permission: 'denied', isSubscribed: true }))).toBe(
      'blocked',
    );
  });

  it('is unsupported without push', () => {
    expect(notificationSetting(device({ canPush: false }))).toBe('unsupported');
    expect(notificationSetting(device({ permission: 'unavailable' }))).toBe('unsupported');
  });
});
