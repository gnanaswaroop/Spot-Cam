/**
 * @file Where the on-screen info band (date, time and place, shown over the camera) sits. It can be moved by holding it and
 * dragging; where it is let go is one of six spots. The capture bar never sits under the band: it moves to the opposite side.
 * Pure functions, so they can be unit tested.
 */

/** The six places the band can dock: top or bottom, and the left, centre or right of that edge. */
export const INFO_DOCKS = ['top-left', 'top', 'top-right', 'bottom-left', 'bottom', 'bottom-right'] as const;
export type InfoDock = (typeof INFO_DOCKS)[number];

/** The band's place when nothing was chosen: across the top. */
export const DEFAULT_INFO_DOCK: InfoDock = 'top';

export const isInfoDock = (value: unknown): value is InfoDock => (INFO_DOCKS as readonly unknown[]).includes(value);

/**
 * The spot the band lands in, from where it was let go on a screen of `width` by `height`. The screen is split in thirds
 * across and in halves down.
 */
export function dockFromPoint(x: number, y: number, width: number, height: number): InfoDock {
  const vertical = y < height / 2 ? 'top' : 'bottom';
  const horizontal = x < width / 3 ? 'left' : x > (2 * width) / 3 ? 'right' : 'centre';
  if (horizontal === 'centre') return vertical;
  return `${vertical}-${horizontal}` as InfoDock;
}

/**
 * Which edges the capture bar sits on, given where the band is, favouring where a thumb reaches. In portrait the bar is along the
 * bottom while the band is across the top; with the band across the bottom the bar becomes an upright column at the side (or goes
 * to the top if that was chosen). In landscape the bar is at the left or the right; a band in a corner on that side pushes it.
 * With no clash, the bar keeps the place chosen in Settings.
 */
export function captureBarSides(
  dock: InfoDock,
  chosen: { portrait: 'top' | 'bottom'; landscape: 'left' | 'right' },
): { portrait: 'top' | 'bottom' | 'side'; landscape: 'left' | 'right' } {
  const vertical = dock.startsWith('top') ? 'top' : 'bottom';
  const horizontal = dock.endsWith('left') ? 'left' : dock.endsWith('right') ? 'right' : 'centre';
  // The bottom is where a thumb reaches, so that is the bar's place: a band across the top leaves it there. A band across the
  // bottom pushes the bar to the side (an upright column, on the same side as in landscape), still under the thumb. The top is
  // only used when it is chosen in Settings and the band is not there.
  const portrait = vertical === 'top' ? 'bottom' : chosen.portrait === 'top' ? 'top' : 'side';
  // A band in a corner clashes with the bar on that side in landscape. A band in the middle leaves the bar's chosen side free.
  let landscape = chosen.landscape;
  if (horizontal === 'left') landscape = 'right';
  else if (horizontal === 'right') landscape = 'left';
  return { portrait, landscape };
}
