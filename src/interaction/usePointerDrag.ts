import { useEffect, type RefObject } from "react";
import type { Mover } from "./useBoard";

const MOUSE_SLOP = 5;
const TOUCH_SLOP = 10;
const HOLD_MS = 240;

/**
 * Drags pieces with a mouse, pen or finger.
 *
 * A mouse lifts a piece once it has moved a little, so a plain click still reaches a link. A finger
 * has to rest on the piece first, so a normal swipe still scrolls. The click that browsers send
 * after a drag is swallowed, so a drag never opens a link.
 */
export function usePointerDrag(page: RefObject<HTMLElement | null>, mover: Mover) {
  useEffect(() => {
    const el = page.current;
    if (!el) return;

    let press: { id: string; pointer: number; touch: boolean; x: number; y: number; timer?: number } | null = null;
    let lifted = false;
    let swallowClick = false;

    const lift = () => {
      if (!press) return;
      lifted = true;
      swallowClick = true;
      mover.grab(press.id, mover.toPage(press.x, press.y));
      if (press.touch) navigator.vibrate?.(8);
      else el.setPointerCapture(press.pointer);
    };

    const end = () => {
      if (press) clearTimeout(press.timer);
      if (lifted) mover.release();
      press = null;
      lifted = false;
    };

    const down = (e: PointerEvent) => {
      if (press) {
        // A second finger means a pinch, so leave the page alone.
        if (!lifted) end();
        return;
      }
      swallowClick = false;
      const target = e.target as HTMLElement;
      const scrap = target.closest<HTMLElement>("[data-scrap][data-movable]");
      if (!scrap || e.button !== 0) return;
      const touch = e.pointerType === "touch";
      // With a mouse, longer text on a piece can be selected instead.
      if (!touch && target.closest("[data-selectable]")) return;
      press = { id: scrap.dataset.scrap!, pointer: e.pointerId, touch, x: e.clientX, y: e.clientY };
      if (touch) press.timer = window.setTimeout(lift, HOLD_MS);
    };

    const pointerMove = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.pointer) return;
      if (!lifted) {
        const far = Math.hypot(e.clientX - press.x, e.clientY - press.y);
        if (press.touch) {
          if (far > TOUCH_SLOP) end();
          return;
        }
        if (far < MOUSE_SLOP) return;
        lift();
      }
      mover.move(mover.toPage(e.clientX, e.clientY));
    };

    const up = (e: PointerEvent) => {
      if (press && e.pointerId === press.pointer) end();
    };
    const holdScroll = (e: TouchEvent) => {
      if (lifted && e.cancelable) e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      if (!swallowClick || e.detail === 0) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const noMenu = (e: Event) => {
      if (press?.touch) e.preventDefault();
    };
    const noNativeDrag = (e: Event) => e.preventDefault();

    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", end);
    el.addEventListener("touchmove", holdScroll, { passive: false });
    el.addEventListener("click", click, true);
    el.addEventListener("contextmenu", noMenu);
    el.addEventListener("dragstart", noNativeDrag);
    return () => {
      end();
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", end);
      el.removeEventListener("touchmove", holdScroll);
      el.removeEventListener("click", click, true);
      el.removeEventListener("contextmenu", noMenu);
      el.removeEventListener("dragstart", noNativeDrag);
    };
  }, [page, mover]);
}
