import { describe, expect, it } from 'vitest';
import { DEFAULT_INFO_DOCK, captureBarSides, dockFromPoint, isInfoDock } from '../../utils/infoDock';

const chosen = { portrait: 'bottom' as const, landscape: 'right' as const };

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

describe('where the capture bar goes so the band does not cover it', () => {
  it('moves to the bottom when the band is across the top in portrait', () => {
    expect(captureBarSides('top', { ...chosen, portrait: 'top' }).portrait).toBe('bottom');
    expect(captureBarSides('top-left', chosen).portrait).toBe('bottom');
  });

  it('stands at the side when the band is across the bottom in portrait', () => {
    expect(captureBarSides('bottom-right', chosen).portrait).toBe('side');
    expect(captureBarSides('bottom', chosen).portrait).toBe('side');
  });

  it('only puts the bar at the top when that is chosen and the band is not there', () => {
    expect(captureBarSides('bottom', { ...chosen, portrait: 'top' }).portrait).toBe('top');
    expect(captureBarSides('top', { ...chosen, portrait: 'top' }).portrait).toBe('bottom');
  });

  it('moves to the other side in landscape when the band is in a corner on one side', () => {
    expect(captureBarSides('top-left', chosen).landscape).toBe('right');
    expect(captureBarSides('bottom-right', chosen).landscape).toBe('left');
  });

  it('keeps the chosen side in landscape when the band is in the middle', () => {
    expect(captureBarSides('top', { portrait: 'bottom', landscape: 'left' }).landscape).toBe('left');
    expect(captureBarSides('bottom', chosen).landscape).toBe('right');
  });
});
