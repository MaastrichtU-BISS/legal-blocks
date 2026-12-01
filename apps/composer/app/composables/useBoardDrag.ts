// What is being dragged onto or across the board.
//
// A drop target cannot read the drag's data until the drop itself, but the
// board has to draw where the block would land while it hovers, so the
// dragged thing is kept here too. One drag at a time, shared by the palette
// and the board.

import { ref } from "vue";

export type Dragged =
  | { from: "palette"; moduleId: string }
  | { from: "board"; index: number }
  | { from: "sign-in" };

const dragged = ref<Dragged | null>(null);

export function useBoardDrag() {
  function start(what: Dragged, e: DragEvent) {
    dragged.value = what;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = what.from === "board" ? "move" : "copy";
      // Some browsers start no drag without data of some kind.
      e.dataTransfer.setData("text/plain", what.from === "palette" ? what.moduleId : what.from);
    }
  }

  function end() {
    dragged.value = null;
  }

  return { dragged, start, end };
}
