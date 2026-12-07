/**
 * @file Keeps the small map for the current place ready, so a photo or a video frame can use it without waiting.
 */
import { useEffect, useRef, useState } from 'react';
import { buildMiniMap } from '../utils/miniMap';

/**
 * The map for the place once it is built: `canvas` (read it when capturing; a ref, so it is always the latest) and `url`
 * (an image address for showing it on screen). Both are null while loading, off, or when the map cannot be had.
 */
export function useMiniMap(latitude: number | undefined, longitude: number | undefined, enabled: boolean) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  // About 10 metres: moving less than that keeps the map already built.
  const key = enabled && latitude !== undefined && longitude !== undefined ? `${latitude.toFixed(4)},${longitude.toFixed(4)}` : '';

  useEffect(() => {
    if (!key) {
      canvas.current = null;
      setUrl(null);
      return;
    }
    let current = true;
    const [lat, lon] = key.split(',').map(Number);
    void buildMiniMap(lat, lon).then(built => {
      if (!current || !built) return;
      canvas.current = built;
      setUrl(built.toDataURL('image/png'));
    });
    return () => {
      current = false;
    };
  }, [key]);

  return { canvas, url };
}
