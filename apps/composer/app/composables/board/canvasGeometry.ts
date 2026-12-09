// The size of things on the canvas, shared by the board and the blueprint so
// a block and its arrows look the same in both.

import type { Manifest } from "@legal-blocks/manifest";
import type { Point } from "../usePlatformDraft";

/** StepCard is 9.5rem wide; a block 6.5rem tall, an adapter 4rem. */
export const CARD_W = 152;
export const CARD_H = 104;
export const ADAPTER_H = 64;

export const isAdapter = (m: Manifest | undefined) => m?.role === "adapter";

export function heightOf(m: Manifest | undefined): number {
  return isAdapter(m) ? ADAPTER_H : CARD_H;
}

/** Where a block's output dot is: the middle of its right edge. */
export function outPoint(at: Point, m: Manifest | undefined): Point {
  return { x: at.x + CARD_W, y: at.y + heightOf(m) / 2 };
}

/** Where a block's input dot is: the middle of its left edge. */
export function inPoint(at: Point, m: Manifest | undefined): Point {
  return { x: at.x, y: at.y + heightOf(m) / 2 };
}
