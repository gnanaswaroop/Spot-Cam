/**
 * @file Keeps the small map for the current place ready, so a photo or a video frame can use it without waiting.
 */
import { useEffect, useRef } from 'react';
import { buildMiniMap } from '../utils/miniMap';

/** The map for the place, once it is built; null while loading, off, or when it cannot be had. Read it when capturing. */
export function useMiniMap(latitude: number | undefined, longitude: number | undefined, enabled: boolean) {
  const map = useRef<HTMLCanvasElement | null>(null);
  // About 10 metres: moving less than that keeps the map already built.
  const key = enabled && latitude !== undefined && longitude !== undefined ? `${latitude.toFixed(4)},${longitude.toFixed(4)}` : '';

  useEffect(() => {
    if (!key) {
      map.current = null;
      return;
    }
    let current = true;
    const [lat, lon] = key.split(',').map(Number);
    void buildMiniMap(lat, lon).then(built => {
      if (current && built) map.current = built;
    });
    return () => {
      current = false;
    };
  }, [key]);

  return map;
}
