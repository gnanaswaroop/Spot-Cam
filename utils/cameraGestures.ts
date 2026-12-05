/**
 * @file The rules for the gestures on the live camera picture: a double tap takes the photo (or starts or stops a video),
 * and a sideways swipe changes Photo and Video. Pure functions, so they can be unit tested.
 */

/** Two taps this close together (ms, px) count as a double tap. */
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_PX = 30;
/** A tap is a short touch that does not move much. */
export const TAP_MAX_MS = 400;
export const TAP_MAX_PX = 10;
/** A swipe is a sideways drag of this many px, or a quicker flick of FLICK_PX at FLICK_SPEED px per ms. */
export const SWIPE_PX = 50;
export const FLICK_PX = 24;
export const FLICK_SPEED = 0.4;

export interface Touch {
  x: number;
  y: number;
  /** When it happened, in ms. */
  t: number;
}

export type Swipe = 'left' | 'right';

const distance = (a: Touch, b: Touch) => Math.hypot(a.x - b.x, a.y - b.y);

/** A short touch that stayed put. */
export const isTap = (start: Touch, end: Touch): boolean => distance(start, end) <= TAP_MAX_PX && end.t - start.t <= TAP_MAX_MS;

/** A tap soon after the previous tap, in about the same place. */
export const isDoubleTap = (previous: Touch | null, tap: Touch): boolean =>
  previous !== null && tap.t - previous.t <= DOUBLE_TAP_MS && distance(previous, tap) <= DOUBLE_TAP_PX;

/** A mostly sideways drag, far or fast enough: 'left' when the finger moved left, 'right' when it moved right. */
export function swipeOf(start: Touch, end: Touch): Swipe | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dy) > Math.abs(dx) * 1.5) return null;
  const speed = Math.abs(dx) / Math.max(end.t - start.t, 1);
  const far = Math.abs(dx) >= SWIPE_PX || (Math.abs(dx) >= FLICK_PX && speed >= FLICK_SPEED);
  if (!far) return null;
  return dx < 0 ? 'left' : 'right';
}

/** Swiping right to left moves to Video, and left to right moves back to Photo. */
export const modeAfterSwipe = (swipe: Swipe): 'photo' | 'video' => (swipe === 'left' ? 'video' : 'photo');
