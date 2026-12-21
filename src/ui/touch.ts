// What phones need from the screens: whether the window is a phone held
// sideways, and a press-and-hold gesture for reading a card.
import { useRef, useSyncExternalStore, type MouseEvent, type PointerEvent } from 'react';

/**
 * A phone held sideways: wide but short. The stylesheets use the same media
 * query (search for max-height: 500px), so keep the two the same.
 */
export const COMPACT_QUERY = '(orientation: landscape) and (max-height: 500px)';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

export const useCompact = () => useMediaQuery(COMPACT_QUERY);

/** How long a press is held before it counts as a press and hold, in milliseconds. */
export const HOLD_MS = 450;
// A finger that moves further than this, in CSS pixels, is scrolling, not holding.
const MOVE_SLOP = 10;

/**
 * Handlers that call onHold when a pointer is held still on the element.
 * The click that ends a hold is swallowed, so holding a card to read it never
 * also plays or picks it. A right click or iOS's own long-press menu counts as
 * a hold too, and the browser's menu is held back.
 */
export function useHold(onHold: (() => void) | undefined) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  if (!onHold) return {};
  const cancel = () => {
    window.clearTimeout(timer.current);
    start.current = null;
  };
  return {
    onPointerDown(e: PointerEvent) {
      if (e.button !== 0) return;
      held.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        held.current = true;
        start.current = null;
        onHold();
      }, HOLD_MS);
    },
    onPointerMove(e: PointerEvent) {
      const from = start.current;
      if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > MOVE_SLOP) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu(e: MouseEvent) {
      e.preventDefault();
      cancel();
      if (!held.current) {
        held.current = true;
        onHold();
      }
    },
    onClickCapture(e: MouseEvent) {
      if (!held.current) return;
      held.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
