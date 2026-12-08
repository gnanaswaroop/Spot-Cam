/**
 * @file The small map drawn in a corner of the picture: OpenStreetMap tiles around the place, with a marker on it.
 * The map is built once when the place is known (not at the moment of capture), so taking a photo never waits for the network.
 */

/** How far the map is zoomed in. 16 shows about 400 metres across, enough to see the street. */
export const MAP_ZOOM = 16;
const TILE = 256;

/** Where a point is on the world's tile grid at `zoom`, in tiles (the whole part is the tile, the fraction the spot in it). */
export function tilePoint(latitude: number, longitude: number, zoom: number = MAP_ZOOM): { x: number; y: number } {
  const n = 2 ** zoom;
  const rad = (latitude * Math.PI) / 180;
  return { x: ((longitude + 180) / 360) * n, y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n };
}

/** The address of one map tile image. */
export const tileUrl = (zoom: number, x: number, y: number): string => `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;

/** The tiles, and the pixel offset of each, that cover a square of `TILE` pixels centred on the point. */
export function tilesFor(latitude: number, longitude: number, zoom: number = MAP_ZOOM): Array<{ x: number; y: number; dx: number; dy: number }> {
  const { x, y } = tilePoint(latitude, longitude, zoom);
  const left = x * TILE - TILE / 2;
  const top = y * TILE - TILE / 2;
  const tiles = [];
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + TILE - 1) / TILE); ty++) {
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + TILE - 1) / TILE); tx++) {
      tiles.push({ x: tx, y: ty, dx: Math.round(tx * TILE - left), dy: Math.round(ty * TILE - top) });
    }
  }
  return tiles;
}

const loadTileImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous'; // so the picture can still be saved from the canvas
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Map tile failed: ${url}`));
    image.src = url;
  });

/**
 * The map as a square picture, or null when the tiles cannot be had (offline, blocked): the photo is then taken without a map.
 * @param loadTile - Fetches one tile image (replaceable in tests).
 */
export async function buildMiniMap(
  latitude: number,
  longitude: number,
  loadTile: (url: string) => Promise<CanvasImageSource> = loadTileImage,
): Promise<HTMLCanvasElement | null> {
  try {
    const tiles = tilesFor(latitude, longitude);
    const images = await Promise.all(tiles.map(tile => loadTile(tileUrl(MAP_ZOOM, tile.x, tile.y))));
    const canvas = document.createElement('canvas');
    canvas.width = TILE;
    canvas.height = TILE;
    const context = canvas.getContext('2d');
    if (!context) return null;
    tiles.forEach((tile, i) => context.drawImage(images[i], tile.dx, tile.dy, TILE, TILE));

    // The marker: a red dot with a white ring, on the exact place (the middle of the map).
    context.beginPath();
    context.arc(TILE / 2, TILE / 2, 11, 0, Math.PI * 2);
    context.fillStyle = '#e11d48';
    context.fill();
    context.lineWidth = 4;
    context.strokeStyle = 'white';
    context.stroke();

    // The credit OpenStreetMap asks for.
    context.font = '600 13px sans-serif';
    const credit = '© OpenStreetMap';
    const width = context.measureText(credit).width + 8;
    context.fillStyle = 'rgba(255, 255, 255, 0.8)';
    context.fillRect(TILE - width, TILE - 18, width, 18);
    context.fillStyle = '#222';
    context.textBaseline = 'middle';
    context.fillText(credit, TILE - width + 4, TILE - 9);
    return canvas;
  } catch {
    return null;
  }
}
