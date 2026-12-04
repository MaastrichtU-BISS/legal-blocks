<script setup lang="ts">
// The connections drawn on the canvas, as curves from an output dot to an
// input dot. One that fits is coral with an arrowhead (DESIGN.md's connector);
// one that does not is dashed, and the board puts a hint on it. While a new
// connection is being drawn, a line follows the pointer.

import type { Link } from "@legal-blocks/manifest";
import type { Point } from "../composables/usePlatformDraft";

defineProps<{
  links: Link[];
  /** Where a link starts and ends, by node id: output and input dots. */
  outAt: (id: string) => Point | undefined;
  inAt: (id: string) => Point | undefined;
  fits: (l: Link) => boolean;
  selected: Link | null;
  /** The line being drawn: from an output dot to the pointer. */
  drawing: { from: Point; to: Point } | null;
  width: number;
  height: number;
}>();

const emit = defineEmits<{ select: [l: Link] }>();

function curve(a: Point, b: Point): string {
  const bend = Math.max(40, Math.abs(b.x - a.x) / 2);
  return `M ${a.x} ${a.y} C ${a.x + bend} ${a.y}, ${b.x - bend} ${b.y}, ${b.x} ${b.y}`;
}

const same = (a: Link | null, b: Link) => !!a && a.from === b.from && a.to === b.to;
</script>

<template>
  <svg class="links" :width="width" :height="height">
    <defs>
      <marker id="lb-link-head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M0 1 L7 4 L0 7 z" class="head" />
      </marker>
    </defs>
    <template v-for="l in links" :key="`${l.from}-${l.to}`">
      <template v-if="outAt(l.from) && inAt(l.to)">
        <!-- A wide invisible stroke, so the thin line is easy to click. -->
        <path class="hit" :d="curve(outAt(l.from)!, inAt(l.to)!)" @click.stop="emit('select', l)" />
        <path
          class="link"
          :class="{ misfit: !fits(l), selected: same(selected, l) }"
          :d="curve(outAt(l.from)!, inAt(l.to)!)"
          :marker-end="fits(l) ? 'url(#lb-link-head)' : undefined"
        />
      </template>
    </template>
    <path v-if="drawing" class="link drawing" :d="curve(drawing.from, drawing.to)" />
  </svg>
</template>

<style scoped>
.links {
  position: absolute;
  inset: 0;
  overflow: visible;
  pointer-events: none;
}

.hit {
  fill: none;
  stroke: transparent;
  stroke-width: 14;
  pointer-events: stroke;
  cursor: pointer;
}

.link {
  fill: none;
  stroke: var(--accent-live);
  stroke-width: 2;
}

.link.misfit {
  stroke: var(--field-edge);
  stroke-dasharray: 6 5;
}

.link.selected {
  stroke-width: 3.5;
}

.link.drawing {
  stroke: var(--accent-live);
  stroke-dasharray: 4 4;
}

.head {
  fill: var(--accent-live);
}
</style>
