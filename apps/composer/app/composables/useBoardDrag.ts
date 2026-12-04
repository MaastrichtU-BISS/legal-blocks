// What is being dragged from the palette onto the board.
//
// A drop target cannot read the drag's data until the drop itself, but the
// board has to know it is a block while it hovers, so the dragged thing is
// kept here too. One drag at a time. Blocks already on the board are moved
// with the pointer instead (CanvasBlock).

import { ref } from "vue";

export type Dragged = { from: "palette"; moduleId: string } | { from: "sign-in" };

const dragged = ref<Dragged | null>(null);

export function useBoardDrag() {
  function start(what: Dragged, e: DragEvent) {
    dragged.value = what;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "copy";
      // Some browsers start no drag without data of some kind.
      e.dataTransfer.setData("text/plain", what.from === "palette" ? what.moduleId : what.from);
    }
  }

  function end() {
    dragged.value = null;
  }

  return { dragged, start, end };
}
