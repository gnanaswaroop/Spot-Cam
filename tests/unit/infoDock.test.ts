import { describe, expect, it } from 'vitest';
import { DEFAULT_INFO_DOCK, captureBarSides, dockForOrientation, dockFromPoint, isInfoDock } from '../../utils/infoDock';

const chosen = { portrait: 'top' as const, landscape: 'right' as const };

describe('where the info band lands', () => {
  const W = 300;
  const H = 600;
  it('lands in a corner when let go in a corner', () => {
    expect(dockFromPoint(20, 30, W, H)).toBe('top-left');
    expect(dockFromPoint(280, 30, W, H)).toBe('top-right');
    expect(dockFromPoint(20, 580, W, H)).toBe('bottom-left');
    expect(dockFromPoint(280, 580, W, H)).toBe('bottom-right');
  });

  it('lands in the middle of the top or bottom edge when let go in the middle', () => {
    expect(dockFromPoint(150, 50, W, H)).toBe('top');
    expect(dockFromPoint(150, 550, W, H)).toBe('bottom');
  });

  it('starts across the top', () => {
    expect(DEFAULT_INFO_DOCK).toBe('top');
    expect(isInfoDock('bottom-right')).toBe(true);
    expect(isInfoDock('middle')).toBe(false);
  });
});

describe('in landscape the band only goes across the top or the bottom', () => {
  const W = 800;
  const H = 360;
  it('a drop in the upper half is the top, in the lower half the bottom, whatever the side', () => {
    expect(dockFromPoint(20, 40, W, H, true)).toBe('top');
    expect(dockFromPoint(400, 40, W, H, true)).toBe('top');
    expect(dockFromPoint(780, 40, W, H, true)).toBe('top');
    expect(dockFromPoint(20, 330, W, H, true)).toBe('bottom');
    expect(dockFromPoint(780, 330, W, H, true)).toBe('bottom');
  });

  it('a corner saved in portrait is shown on its top or bottom edge in landscape', () => {
    expect(dockForOrientation('top-left', true)).toBe('top');
    expect(dockForOrientation('bottom-right', true)).toBe('bottom');
    expect(dockForOrientation('bottom-right', false)).toBe('bottom-right');
  });
});

describe('where the capture bar goes so the band does not cover it', () => {
  it('is along the bottom while the band is across the top (the default)', () => {
    expect(captureBarSides('top', chosen).portrait).toBe('bottom');
    expect(captureBarSides('top-left', chosen).portrait).toBe('bottom');
  });

  it('goes to the top when the band is across the bottom (the default)', () => {
    expect(captureBarSides('bottom-right', chosen).portrait).toBe('top');
    expect(captureBarSides('bottom', chosen).portrait).toBe('top');
  });

  it('stands at the side when the band is across the bottom and a side column is chosen', () => {
    const side = { ...chosen, portrait: 'side' as const };
    expect(captureBarSides('bottom-right', side).portrait).toBe('side');
    expect(captureBarSides('bottom', side).portrait).toBe('side');
    expect(captureBarSides('top', side).portrait).toBe('bottom');
  });

  it('moves to the other side in landscape when the band is in a corner on one side', () => {
    expect(captureBarSides('top-left', chosen).landscape).toBe('right');
    expect(captureBarSides('bottom-right', chosen).landscape).toBe('left');
  });

  it('keeps the chosen side in landscape when the band is in the middle', () => {
    expect(captureBarSides('top', { portrait: 'top', landscape: 'left' }).landscape).toBe('left');
    expect(captureBarSides('bottom', chosen).landscape).toBe('right');
  });
});
