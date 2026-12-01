// Where a block dropped on the pipeline lands.
//
// The nearest block decides: drop left of its centre and the new one goes
// before it, as its input; right of it, after it, as its output. Between two
// blocks that is the same answer from either side, so the gap between them is
// one place. Positions are the board's, in pixels.

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The position the dropped block takes, counting the blocks as they are now. */
export function insertionIndex(x: number, y: number, boxes: Box[]): number {
  if (!boxes.length) return 0;
  let nearest = 0;
  let best = Infinity;
  boxes.forEach((b, i) => {
    const d = Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2));
    if (d < best) {
      best = d;
      nearest = i;
    }
  });
  const b = boxes[nearest]!;
  return x < b.left + b.width / 2 ? nearest : nearest + 1;
}

/** Where to draw the marker for a position: a bar beside the block it touches. */
export function markerAt(index: number, boxes: Box[], gap = 8): Box | null {
  if (!boxes.length) return null;
  const before = index < boxes.length;
  const b = before ? boxes[index]! : boxes[boxes.length - 1]!;
  return { left: before ? b.left - gap / 2 - 1 : b.left + b.width + gap / 2 - 1, top: b.top, width: 2, height: b.height };
}
