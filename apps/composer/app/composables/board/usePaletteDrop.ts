// The board as a drop target for blocks dragged from the palette.

import { ref, type Ref } from "vue";
import type { Point } from "../usePlatformDraft";
import { CARD_H, CARD_W } from "./canvasGeometry";
import { useBoardDrag, type Dragged } from "./useBoardDrag";

export function usePaletteDrop(
  board: Ref<HTMLElement | null>,
  toCanvas: (e: DragEvent) => Point,
  dropped: (what: Dragged, at: Point) => void,
) {
  const { dragged, end } = useBoardDrag();
  /** Whether a block is held over the board right now. */
  const over = ref(false);

  function onDragOver(e: DragEvent) {
    if (!dragged.value) return;
    e.preventDefault();
    over.value = true;
  }

  function onDragLeave(e: DragEvent) {
    // Moving onto a child of the board is not leaving it.
    if (!board.value?.contains(e.relatedTarget as Node | null)) over.value = false;
  }

  function onDrop(e: DragEvent) {
    const what = dragged.value;
    if (!what) return;
    e.preventDefault();
    const p = toCanvas(e);
    // Centred on the pointer, as if the card were held by its middle.
    dropped(what, { x: p.x - CARD_W / 2, y: p.y - CARD_H / 2 });
    over.value = false;
    end();
  }

  return { dragged, over, onDragOver, onDragLeave, onDrop };
}
