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
 * across and in halves down. In landscape only the halves count: the capture column is at one side, so the band goes across
 * the top or the bottom, and a left or right drop does not move it.
 */
export function dockFromPoint(x: number, y: number, width: number, height: number, landscape = false): InfoDock {
  const vertical = y < height / 2 ? 'top' : 'bottom';
  if (landscape) return vertical;
  const horizontal = x < width / 3 ? 'left' : x > (2 * width) / 3 ? 'right' : 'centre';
  if (horizontal === 'centre') return vertical;
  return `${vertical}-${horizontal}` as InfoDock;
}

/**
 * The spot the band is shown in. In landscape a band in a corner is shown on its top or bottom edge, so it never pushes the
 * capture column; in portrait it is shown where it was put.
 */
export function dockForOrientation(dock: InfoDock, landscape: boolean): InfoDock {
  if (!landscape) return dock;
  return dock.startsWith('top') ? 'top' : 'bottom';
}

/**
 * Which edges the capture bar sits on. In portrait the bar takes the edge the band is not on: along the bottom while the band is
 * across the top, and along the top while the band is across the bottom - or an upright column at the side when that is chosen in
 * Settings. In landscape the bar is at the left or the right; a band in a corner on that side pushes it to the other side.
 */
export function captureBarSides(
  dock: InfoDock,
  chosen: { portrait: 'top' | 'side'; landscape: 'left' | 'right' },
): { portrait: 'top' | 'bottom' | 'side'; landscape: 'left' | 'right' } {
  const vertical = dock.startsWith('top') ? 'top' : 'bottom';
  const horizontal = dock.endsWith('left') ? 'left' : dock.endsWith('right') ? 'right' : 'centre';
  // A band across the top leaves the bar along the bottom. A band across the bottom moves the bar to the top, or to an upright
  // column at the side when that is chosen in Settings (on the same side as in landscape, so the thumb reaches it).
  const portrait = vertical === 'top' ? 'bottom' : chosen.portrait === 'side' ? 'side' : 'top';
  // A band in a corner clashes with the bar on that side in landscape. A band in the middle leaves the bar's chosen side free.
  let landscape = chosen.landscape;
  if (horizontal === 'left') landscape = 'right';
  else if (horizontal === 'right') landscape = 'left';
  return { portrait, landscape };
}
