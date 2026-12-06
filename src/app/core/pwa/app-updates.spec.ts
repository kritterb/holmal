import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { AppUpdates, UPDATE_CHECK_INTERVAL_MS } from './app-updates';

function setUp() {
  const versionUpdates = new Subject<VersionEvent>();
  const swUpdate = {
    isEnabled: true,
    versionUpdates,
    unrecoverable: new Subject(),
    checkForUpdate: vi.fn(async () => true),
  };

  const visibilityListeners: (() => void)[] = [];
  const fakeDocument = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (_type: string, listener: () => void) => visibilityListeners.push(listener),
    location: { reload: vi.fn() },
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: SwUpdate, useValue: swUpdate },
      { provide: DOCUMENT, useValue: fakeDocument },
    ],
  });
  TestBed.inject(AppUpdates).start();

  return {
    swUpdate,
    reload: fakeDocument.location.reload,
    newVersionReady: () => versionUpdates.next({ type: 'VERSION_READY' } as VersionEvent),
    switchTo: (state: DocumentVisibilityState) => {
      fakeDocument.visibilityState = state;
      visibilityListeners.forEach((listener) => listener());
    },
  };
}

describe('AppUpdates', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('looks for a new version when the app comes back to the foreground', () => {
    const { swUpdate, switchTo } = setUp();

    switchTo('hidden');
    switchTo('visible');

    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it('looks for a new version regularly while the app is open', () => {
    const { swUpdate } = setUp();

    vi.advanceTimersByTime(UPDATE_CHECK_INTERVAL_MS * 2);

    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(2);
  });

  it('applies a new version only when the app goes to the background', () => {
    const { reload, newVersionReady, switchTo } = setUp();

    newVersionReady();
    expect(reload).not.toHaveBeenCalled();

    switchTo('hidden');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload when going to the background without an update', () => {
    const { reload, switchTo } = setUp();

    switchTo('hidden');

    expect(reload).not.toHaveBeenCalled();
  });
});
