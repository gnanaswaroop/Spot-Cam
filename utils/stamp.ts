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
 * Sizes follow the width of the picture.
 */
export function drawStamp(context: CanvasRenderingContext2D, width: number, height: number, text: StampText): void {
  const pad = Math.round(width / 50);
  const headSize = Math.round(width / 32);
  const addrSize = Math.round(width / 38);
  const headLine = Math.round(headSize * 1.35);
  const addrLine = Math.round(addrSize * 1.35);

  // Wrap the address into lines that fit the picture.
  context.font = `600 ${addrSize}px ${FONT_FAMILY_OVERLAY}`;
  const addrLines = wrapWords(text.address, width * 0.92, t => context.measureText(t).width);

  // Only the parts with words are drawn: a part that is switched off in Settings is left out, and so is the band if nothing is left.
  const headLines = [text.dateTime, text.coordinates].filter(Boolean);
  if (headLines.length === 0 && addrLines.length === 0) return;

  const bandHeight = pad * 2 + headLines.length * headLine + addrLines.length * addrLine;
  const top = text.position === 'bottom' ? Math.max(0, height - bandHeight) : 0;
  context.fillStyle = 'rgba(0, 0, 0, 0.55)';
  context.fillRect(0, top, width, bandHeight);

  context.fillStyle = 'white';
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.shadowColor = 'rgba(0, 0, 0, 0.9)';
  context.shadowBlur = 4;

  let y = top + pad + headSize;
  context.font = `700 ${headSize}px ${FONT_FAMILY_OVERLAY}`;
  for (const l of headLines) {
    context.fillText(l, width / 2, y);
    y += headLine;
  }
  // The address starts one line below the last heading line (or at the top of the band when there is no heading).
  y = top + pad + (headLines.length > 0 ? headSize + (headLines.length - 1) * headLine + addrLine : addrSize);
  context.font = `600 ${addrSize}px ${FONT_FAMILY_OVERLAY}`;
  for (const l of addrLines) {
    context.fillText(l, width / 2, y);
    y += addrLine;
  }
  context.shadowBlur = 0;
}
