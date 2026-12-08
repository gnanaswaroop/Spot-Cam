/**
 * @file The date, time and place stamp drawn into the pixels of a photo, and onto every frame of a video.
 */
import { FONT_FAMILY_OVERLAY } from './constants';

/** Where the stamp goes: across the top or the bottom of the picture. */
export type StampPosition = 'top' | 'bottom';

/** What the stamp says. An empty address means only the coordinates are stamped. */
export interface StampText {
  dateTime: string;
  coordinates: string;
  address: string;
  /** Where the band goes. Missing means the top. */
  position?: StampPosition;
  /** The small map of the place, drawn at one end of the band. Missing means no map. */
  map?: CanvasImageSource | null;
  /** Which end of the band has the map; the text is at the other end. Missing means the right. */
  mapSide?: 'left' | 'right';
}

/** Breaks `text` into lines no wider than `maxWidth` (as `measure` reports), splitting only between words. */
export function wrapWords(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ').filter(Boolean)) {
    const test = line ? `${line} ${word}` : word;
    if (line && measure(test) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Draws the stamp: bold sans text on a translucent dark band across the top (or the bottom), so it stays readable on any picture.
 * With a small map, the map takes one end of the band and the text the other (left or right aligned); without one the text is centred.
 * Sizes follow the width of the picture.
 */
export function drawStamp(context: CanvasRenderingContext2D, width: number, height: number, text: StampText): void {
  const pad = Math.round(width / 50);
  const headSize = Math.round(width / 32);
  const addrSize = Math.round(width / 38);
  const headLine = Math.round(headSize * 1.35);
  const addrLine = Math.round(addrSize * 1.35);

  const mapSide = text.map ? (text.mapSide ?? 'right') : null;
  const mapSize = mapSide ? Math.round(width * 0.2) : 0;
  // The text has the rest of the band, beside the map (or nearly all of the width when there is no map).
  const textWidth = mapSide ? width - mapSize - pad * 3 : width * 0.92;

  // Wrap the address into lines that fit.
  context.font = `600 ${addrSize}px ${FONT_FAMILY_OVERLAY}`;
  const addrLines = wrapWords(text.address, textWidth, t => context.measureText(t).width);

  // Only the parts with words are drawn: a part that is switched off in Settings is left out, and so is the band if nothing is left.
  const headLines = [text.dateTime, text.coordinates].filter(Boolean);
  if (headLines.length === 0 && addrLines.length === 0 && !mapSide) return;

  const textHeight = headLines.length * headLine + addrLines.length * addrLine;
  const bandHeight = pad * 2 + Math.max(textHeight, mapSize);
  const top = text.position === 'bottom' ? Math.max(0, height - bandHeight) : 0;
  context.fillStyle = 'rgba(0, 0, 0, 0.55)';
  context.fillRect(0, top, width, bandHeight);

  if (mapSide && text.map) {
    const x = mapSide === 'left' ? pad : width - pad - mapSize;
    const y = top + Math.round((bandHeight - mapSize) / 2);
    const border = Math.max(2, Math.round(width / 400));
    context.fillStyle = 'white';
    context.fillRect(x - border, y - border, mapSize + border * 2, mapSize + border * 2);
    context.drawImage(text.map, x, y, mapSize, mapSize);
  }

  context.fillStyle = 'white';
  context.shadowColor = 'rgba(0, 0, 0, 0.9)';
  context.shadowBlur = 4;
  context.textBaseline = 'alphabetic';
  // Where the text sits: centred with no map; otherwise against the edge opposite the map, centred up and down in the band.
  let textX = width / 2;
  context.textAlign = 'center';
  if (mapSide === 'right') {
    textX = pad;
    context.textAlign = 'left';
  } else if (mapSide === 'left') {
    textX = width - pad;
    context.textAlign = 'right';
  }
  const textTop = top + pad + Math.max(0, Math.round((mapSize - textHeight) / 2));

  let y = textTop + headSize;
  context.font = `700 ${headSize}px ${FONT_FAMILY_OVERLAY}`;
  for (const l of headLines) {
    context.fillText(l, textX, y);
    y += headLine;
  }
  // The address starts one line below the last heading line (or at the top of the text when there is no heading).
  y = textTop + (headLines.length > 0 ? headSize + (headLines.length - 1) * headLine + addrLine : addrSize);
  context.font = `600 ${addrSize}px ${FONT_FAMILY_OVERLAY}`;
  for (const l of addrLines) {
    context.fillText(l, textX, y);
    y += addrLine;
  }
  context.shadowBlur = 0;
}
