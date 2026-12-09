<script setup lang="ts">
// The arrows on a canvas: curves from an output dot to an input dot. How each
// is drawn is the caller's: on the board one that fits is ink (near black)
// with an arrowhead (DESIGN.md's connector), so it stands apart from the
// blocks' many colours, and one that does not is dashed grey; in the
// blueprint the arrows kept are ink, what the picks could go on to is teal,
// and the rest is faint. While a new connection is being drawn, a line follows
// the pointer.

import type { Link } from "@legal-blocks/manifest";
import type { Lane } from "../../composables/blueprint";
import type { Point } from "../../composables/usePlatformDraft";

const props = defineProps<{
  links: Link[];
  /** Where a link starts and ends, by node id: output and input dots. */
  outAt: (id: string) => Point | undefined;
  inAt: (id: string) => Point | undefined;
  /** "fit", "misfit", "on-path", "offered", "faint", plus "selected". */
  linkClass: (l: Link) => string;
  /** The line being drawn: from an output dot to the pointer. */
  drawing: { from: Point; to: Point } | null;
  /** Whether a click on this link selects it. */
  clickable: (l: Link) => boolean;
  /** Lanes an arrow runs along across the columns it passes (the blueprint). */
  lanesOf?: (l: Link) => Lane[] | undefined;
  width: number;
  height: number;
}>();

const emit = defineEmits<{ select: [l: Link] }>();

/** Each kind of arrow gets its own head, in its own colour. */
const HEADS = ["fit", "on-path", "offered", "plain", "faint"];

function bendTo(a: Point, b: Point): string {
  const bend = Math.max(40, Math.abs(b.x - a.x) / 2);
  return `C ${a.x + bend} ${a.y}, ${b.x - bend} ${b.y}, ${b.x} ${b.y}`;
}

function curve(a: Point, b: Point): string {
  return `M ${a.x} ${a.y} ${bendTo(a, b)}`;
}

/** An arrow's path: one curve, or curves between the straight lanes it runs along. */
function route(l: Link, a: Point, b: Point): string {
  const lanes = props.lanesOf?.(l) ?? [];
  let d = `M ${a.x} ${a.y}`;
  let at = a;
  for (const lane of lanes) {
    d += ` ${bendTo(at, { x: lane.left, y: lane.y })} L ${lane.right} ${lane.y}`;
    at = { x: lane.right, y: lane.y };
  }
  return `${d} ${bendTo(at, b)}`;
}

function head(classes: string): string | undefined {
  const kind = HEADS.find((h) => classes.split(" ").includes(h));
  return kind ? `url(#lb-head-${kind})` : undefined;
}
</script>

<template>
  <svg class="links" :width="width" :height="height">
    <defs>
      <marker
        v-for="h in HEADS"
        :id="`lb-head-${h}`"
        :key="h"
        viewBox="0 0 8 8"
        refX="7"
        refY="4"
        markerWidth="6"
        markerHeight="6"
        orient="auto"
      >
        <path d="M0 1 L7 4 L0 7 z" class="head" :class="h" />
      </marker>
    </defs>
    <template v-for="l in links" :key="`${l.from}-${l.to}`">
      <template v-if="outAt(l.from) && inAt(l.to)">
        <!-- A wide invisible stroke, so the thin line is easy to click. -->
        <path v-if="clickable(l)" class="hit" :d="route(l, outAt(l.from)!, inAt(l.to)!)" @click.stop="emit('select', l)" />
        <path
          class="link"
          :class="linkClass(l)"
          :d="route(l, outAt(l.from)!, inAt(l.to)!)"
          :marker-end="head(linkClass(l))"
        />
      </template>
    </template>
    <path v-if="drawing" class="link drawing" :d="curve(drawing.from, drawing.to)" marker-end="url(#lb-head-fit)" />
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
  stroke: var(--field-edge);
  stroke-width: 1.5;
}

.link.fit,
.link.on-path {
  stroke: var(--ink);
  stroke-width: 2;
}

.link.on-path {
  stroke-width: 3;
}

.link.misfit {
  stroke: var(--field-edge);
  stroke-dasharray: 6 5;
}

.link.offered {
  stroke: var(--accent-interactive);
  stroke-dasharray: 5 4;
  stroke-width: 2;
}

.link.faint {
  stroke: var(--rule);
}

.link.selected {
  stroke-width: 3.5;
}

.link.drawing {
  stroke: var(--ink);
  stroke-dasharray: 4 4;
}

.head {
  fill: var(--field-edge);
}

.head.fit,
.head.on-path {
  fill: var(--ink);
}

.head.offered {
  fill: var(--accent-interactive);
}

.head.faint {
  fill: var(--rule);
}
</style>
