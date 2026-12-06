/**
 * The picture's stamp edge and the on-screen band share one saved place: the band's. Runs in Node with a fake localStorage.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getInfoDock, getStampPosition, setInfoDock, setStampPosition } from '../../utils/settings';

const KEY = 'spotcam-settings';

function fakeStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

describe('the stamp edge follows the on-screen band', () => {
  let storage: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    storage = fakeStorage();
    vi.stubGlobal('window', { localStorage: storage });
  });

  it('is the top, with the band across the top, by default', () => {
    expect(getInfoDock()).toBe('top');
    expect(getStampPosition()).toBe('top');
  });

  it('choosing the bottom in Settings puts the band across the bottom, so the preview and the picture agree', () => {
    setStampPosition('bottom');
    expect(getInfoDock()).toBe('bottom');
    expect(getStampPosition()).toBe('bottom');
    setStampPosition('top');
    expect(getInfoDock()).toBe('top');
    expect(getStampPosition()).toBe('top');
  });

  it('moving the band to a bottom corner puts the stamp at the bottom, and a top corner at the top', () => {
    setInfoDock('bottom-right');
    expect(getStampPosition()).toBe('bottom');
    setInfoDock('top-left');
    expect(getStampPosition()).toBe('top');
  });

  it('keeps a bottom stamp position chosen before the band could be moved', () => {
    storage.setItem(KEY, JSON.stringify({ stampPosition: 'bottom' }));
    expect(getInfoDock()).toBe('bottom');
    expect(getStampPosition()).toBe('bottom');
  });

  it('drops that earlier value once the band is placed, so it cannot come back', () => {
    storage.setItem(KEY, JSON.stringify({ stampPosition: 'bottom' }));
    setInfoDock('top');
    expect(JSON.parse(storage.getItem(KEY) ?? '{}').stampPosition).toBeUndefined();
    expect(getStampPosition()).toBe('top');
  });
});
