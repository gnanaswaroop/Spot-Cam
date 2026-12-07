import { describe, expect, it } from 'vitest';
import { MAP_ZOOM, tilePoint, tilesFor, tileUrl } from '../../utils/miniMap';

describe('the mini map tiles', () => {
  it('puts the point 0,0 in the middle of the world grid', () => {
    const { x, y } = tilePoint(0, 0, 1);
    expect(x).toBeCloseTo(1, 6);
    expect(y).toBeCloseTo(1, 6);
  });

  it('finds the known tile for a place (Paris at zoom 16)', () => {
    const { x, y } = tilePoint(48.85837, 2.29448, 16);
    expect(Math.floor(x)).toBe(33_185);
    expect(Math.floor(y)).toBe(22_545);
  });

  it('asks for the one to four tiles that cover the square around the point, each placed so the point is in the middle', () => {
    for (const [lat, lon] of [[48.85837, 2.29448], [17.4435, 78.3772], [-33.8688, 151.2093], [0.0001, 0.0001]]) {
      const tiles = tilesFor(lat, lon);
      expect(tiles.length).toBeGreaterThanOrEqual(1);
      expect(tiles.length).toBeLessThanOrEqual(4);
      const { x, y } = tilePoint(lat, lon, MAP_ZOOM);
      const first = tiles[0];
      // The point's pixel inside the tile's picture lands at the middle (128) of the 256 square.
      expect(Math.abs(first.dx + (x - first.x) * 256 - 128)).toBeLessThanOrEqual(1);
      expect(Math.abs(first.dy + (y - first.y) * 256 - 128)).toBeLessThanOrEqual(1);
    }
  });

  it('builds the OpenStreetMap tile address', () => {
    expect(tileUrl(16, 33185, 22545)).toBe('https://tile.openstreetmap.org/16/33185/22545.png');
  });
});
