import { describe, expect, it } from 'vitest';
import { isDoubleTap, isTap, modeAfterSwipe, swipeOf } from '../../utils/cameraGestures';

const at = (x: number, y: number, t: number) => ({ x, y, t });

describe('taps', () => {
  it('a short touch that stays put is a tap', () => {
    expect(isTap(at(100, 100, 0), at(103, 102, 150))).toBe(true);
  });

  it('a long press or a drag is not a tap', () => {
    expect(isTap(at(100, 100, 0), at(100, 100, 900))).toBe(false);
    expect(isTap(at(100, 100, 0), at(160, 100, 100))).toBe(false);
  });

  it('two taps close in time and place are a double tap', () => {
    expect(isDoubleTap(at(100, 100, 0), at(110, 105, 250))).toBe(true);
  });

  it('a second tap too late, or far away, is not a double tap', () => {
    expect(isDoubleTap(at(100, 100, 0), at(100, 100, 400))).toBe(false);
    expect(isDoubleTap(at(100, 100, 0), at(180, 100, 200))).toBe(false);
    expect(isDoubleTap(null, at(100, 100, 200))).toBe(false);
  });
});

describe('swipes', () => {
  it('a far drag to the left is a left swipe, and to the right a right swipe', () => {
    expect(swipeOf(at(200, 300, 0), at(120, 305, 300))).toBe('left');
    expect(swipeOf(at(120, 300, 0), at(200, 300, 300))).toBe('right');
  });

  it('a quick short flick counts too', () => {
    expect(swipeOf(at(200, 300, 0), at(170, 300, 50))).toBe('left');
  });

  it('a slow short drag, or a mostly vertical one, is not a swipe', () => {
    expect(swipeOf(at(200, 300, 0), at(170, 300, 800))).toBeNull();
    expect(swipeOf(at(200, 300, 0), at(120, 430, 300))).toBeNull();
  });

  it('a right to left swipe moves to Video, and left to right moves back to Photo', () => {
    expect(modeAfterSwipe('left')).toBe('video');
    expect(modeAfterSwipe('right')).toBe('photo');
  });
});
