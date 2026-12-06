import { describe, expect, it, vi } from 'vitest';
import { drawStamp, type StampText } from '../../utils/stamp';
import { getStampPosition } from '../../utils/settings';

/** A canvas context that records where the band and the text are drawn. */
function fakeContext() {
  const rects: number[][] = [];
  const texts: Array<{ text: string; y: number }> = [];
  const context = {
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
    measureText: (t: string) => ({ width: t.length * 8 }),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => rects.push([x, y, w, h])),
    fillText: vi.fn((text: string, _x: number, y: number) => texts.push({ text, y })),
  };
  return { context: context as unknown as CanvasRenderingContext2D, rects, texts };
}

const stamp: StampText = { dateTime: 'Dec 6, 2026, 10:00', coordinates: 'Lat: 17.44350, Lon: 78.37720', address: 'HITEC City, Hyderabad' };

describe('where the stamp text goes', () => {
  it('is across the top of the picture by default', () => {
    const { context, rects, texts } = fakeContext();
    drawStamp(context, 800, 600, stamp);
    const [x, y, w, h] = rects[0];
    expect([x, y, w]).toEqual([0, 0, 800]);
    expect(h).toBeGreaterThan(0);
    expect(Math.max(...texts.map(t => t.y))).toBeLessThan(h);
  });

  it('is across the bottom of the picture when chosen, with the text inside that band', () => {
    const { context, rects, texts } = fakeContext();
    drawStamp(context, 800, 600, { ...stamp, position: 'bottom' });
    const [, y, , h] = rects[0];
    expect(y + h).toBe(600);
    expect(y).toBeGreaterThan(300);
    for (const t of texts) {
      expect(t.y).toBeGreaterThanOrEqual(y);
      expect(t.y).toBeLessThanOrEqual(600);
    }
  });

  it('is the top unless the person chose the bottom (nothing stored means the top)', () => {
    expect(getStampPosition()).toBe('top');
  });
});
