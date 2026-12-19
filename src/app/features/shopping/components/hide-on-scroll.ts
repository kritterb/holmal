/** Scrolling less than this (px) is ignored, so a shaky thumb doesn't make buttons flicker. */
const MIN_SCROLL_DELTA = 8;
/** Near the top or bottom of the page the buttons always show (nothing is under them there). */
const EDGE_DISTANCE = 40;

export interface ScrollPosition {
  /** window.scrollY */
  top: number;
  /** How far the page can scroll at most. */
  maxTop: number;
}

/**
 * Floating buttons hide while scrolling down (so they don't cover what you're
 * about to tap) and come back when scrolling up or at the top or bottom.
 */
export function shouldShowWhileScrolling(
  previousTop: number,
  current: ScrollPosition,
  isShowing: boolean,
): boolean {
  if (current.top <= EDGE_DISTANCE || current.top >= current.maxTop - EDGE_DISTANCE) {
    return true;
  }
  const delta = current.top - previousTop;
  if (Math.abs(delta) < MIN_SCROLL_DELTA) {
    return isShowing;
  }
  return delta < 0;
}
