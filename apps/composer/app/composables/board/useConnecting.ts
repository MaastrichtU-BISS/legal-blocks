// Drawing an arrow from one block's output dot to another's input dot.
//
// Two gestures do it. Click the output dot, then click an input dot; or press
// on the output dot and let go on the input dot. Either way the arrow's tip
// follows the pointer until it lands.

import { computed, ref } from "vue";
import type { Point } from "../usePlatformDraft";

/** Past this many pixels a press on an output dot is a drag, not a click. */
const DRAG_THRESHOLD = 4;

export interface ConnectingOptions {
  /** Where a block's output dot is on the canvas. */
  outAt(id: string): Point | undefined;
  /** A pointer position, in canvas coordinates. */
  toCanvas(e: { clientX: number; clientY: number }): Point;
  connect(from: string, to: string): void;
}

export function useConnecting(o: ConnectingOptions) {
  /** The block an arrow is being drawn from. */
  const from = ref<string | null>(null);
  const pointer = ref<Point>({ x: 0, y: 0 });

  /** The arrow being drawn, from its dot to the pointer. */
  const drawing = computed(() => {
    const start = from.value && o.outAt(from.value);
    return start ? { from: start, to: pointer.value } : null;
  });

  function cancel() {
    from.value = null;
  }

  /** On an output dot. Clicking the same dot again lets it go. */
  function start(id: string, pressed: boolean) {
    if (from.value === id) return cancel();
    from.value = id;
    // The arrow starts at the dot, not wherever the pointer last was.
    pointer.value = o.outAt(id) ?? pointer.value;
    if (pressed) followPress(id);
  }

  /** On an input dot. */
  function finish(to: string) {
    if (!from.value || from.value === to) return;
    o.connect(from.value, to);
    cancel();
  }

  function follow(e: PointerEvent) {
    if (from.value) pointer.value = o.toCanvas(e);
  }

  /**
   * Pressed on an output dot: if the pointer then travels, letting go over an
   * input dot connects, and anywhere else lets the connection go. A press that
   * does not travel is a click, and the next click on an input finishes it.
   */
  function followPress(id: string) {
    let origin: Point | null = null;
    let travelled = false;

    const onMove = (e: PointerEvent) => {
      origin ??= { x: e.clientX, y: e.clientY };
      travelled ||= Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > DRAG_THRESHOLD;
      pointer.value = o.toCanvas(e);
    };

    const onUp = (e: PointerEvent) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (!travelled) return;
      const input = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-input-of]");
      if (input && from.value === id) finish(input.dataset.inputOf!);
      else cancel();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return { from, drawing, start, finish, follow, cancel };
}
