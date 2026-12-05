/**
 * @file Taps and swipes on the live camera picture. A double tap takes the photo (or starts or stops a video) and a
 * sideways swipe changes Photo and Video. The caller spreads the handlers onto the picture element, and passes what to do
 * for each gesture. Any second finger cancels the gesture, so pinching the picture never counts as a tap or a swipe.
 */
import { PointerEvent, useCallback, useEffect, useRef } from 'react';
import { type Swipe, type Touch, isDoubleTap, isTap, swipeOf } from '../utils/cameraGestures';

interface Latest {
  onDoubleTap: () => void;
  onSwipe: (swipe: Swipe) => void;
}

export function useCameraGestures(onDoubleTap: () => void, onSwipe: (swipe: Swipe) => void) {
  const latest = useRef<Latest>({ onDoubleTap, onSwipe });
  useEffect(() => {
    latest.current = { onDoubleTap, onSwipe };
  }, [onDoubleTap, onSwipe]);

  const down = useRef(new Map<number, { x: number; y: number }>());
  // The one finger that may still become a tap or a swipe; null once a second finger has touched.
  const gesture = useRef<{ id: number; start: Touch } | null>(null);
  const lastTap = useRef<Touch | null>(null);

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    down.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (down.current.size === 1) {
      gesture.current = { id: e.pointerId, start: { x: e.clientX, y: e.clientY, t: performance.now() } };
    } else {
      gesture.current = null;
      lastTap.current = null;
    }
  }, []);

  const onPointerUp = useCallback((e: PointerEvent<HTMLElement>) => {
    if (!down.current.delete(e.pointerId) || down.current.size > 0) return;
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.id !== e.pointerId) {
      lastTap.current = null;
      return;
    }
    const end: Touch = { x: e.clientX, y: e.clientY, t: performance.now() };
    const swipe = swipeOf(g.start, end);
    if (swipe) {
      lastTap.current = null;
      latest.current.onSwipe(swipe);
    } else if (isTap(g.start, end)) {
      if (isDoubleTap(lastTap.current, end)) {
        lastTap.current = null;
        latest.current.onDoubleTap();
      } else {
        lastTap.current = end;
      }
    } else {
      lastTap.current = null;
    }
  }, []);

  const onPointerCancel = useCallback((e: PointerEvent<HTMLElement>) => {
    down.current.delete(e.pointerId);
    gesture.current = null;
    lastTap.current = null;
  }, []);

  return { onPointerDown, onPointerUp, onPointerCancel };
}
