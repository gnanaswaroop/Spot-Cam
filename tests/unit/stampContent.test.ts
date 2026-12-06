import { describe, expect, it, vi } from 'vitest';
import { drawStamp, type StampText } from '../../utils/stamp';

/** A canvas context that records the band and the lines of text drawn. */
function fakeContext() {
  const rects: number[][] = [];
  const texts: string[] = [];
  const context = {
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    shadowColor: '',
    shadowBlur: 0,
    measureText: (t: string) => ({ width: t.length * 8 }),
    fillRect: vi.fn((x: number, y: number, w: number, h: number) => rects.push([x, y, w, h])),
    fillText: vi.fn((text: string) => texts.push(text)),
  };
  return { context: context as unknown as CanvasRenderingContext2D, rects, texts };
}

const full: StampText = { dateTime: 'Dec 6, 2026, 10:00', coordinates: 'Lat: 17.44350, Lon: 78.37720', address: 'HITEC City, Hyderabad' };

describe('what is written on the picture', () => {
  it('draws the date, the coordinates and the address when all are given', () => {
    const { context, texts } = fakeContext();
    drawStamp(context, 800, 600, full);
    expect(texts).toEqual([full.dateTime, full.coordinates, full.address]);
  });

  it('leaves out the date and time when they are switched off, and keeps the place', () => {
    const { context, texts } = fakeContext();
    drawStamp(context, 800, 600, { ...full, dateTime: '' });
    expect(texts).toEqual([full.coordinates, full.address]);
  });

  it('draws only the address when the coordinates are switched off too', () => {
    const { context, texts } = fakeContext();
    drawStamp(context, 800, 600, { ...full, dateTime: '', coordinates: '' });
    expect(texts).toEqual([full.address]);
  });

  it('draws no band at all when nothing is left to write', () => {
    const { context, rects, texts } = fakeContext();
    drawStamp(context, 800, 600, { dateTime: '', coordinates: '', address: '' });
    expect(rects).toEqual([]);
    expect(texts).toEqual([]);
  });

  it('gives a smaller band when fewer lines are written', () => {
    const a = fakeContext();
    drawStamp(a.context, 800, 600, full);
    const b = fakeContext();
    drawStamp(b.context, 800, 600, { ...full, dateTime: '', coordinates: '' });
    expect(b.rects[0][3]).toBeLessThan(a.rects[0][3]);
  });
});
