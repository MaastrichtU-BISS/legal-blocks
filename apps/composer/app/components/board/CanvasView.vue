<script setup lang="ts">
// Blocks where they sit, and the arrows between them: the picture shared by
// the board, where people edit it, and the blueprint, where they only look and
// pick. What changes between the two is passed in: whether blocks can be
// moved and connected, how each arrow and block is marked, and what is drawn
// on top (the board's hints).

import type { Link } from "@legal-blocks/manifest";
import CanvasBlock, { type InputState, type Mark } from "./CanvasBlock.vue";
import CanvasLinks from "./CanvasLinks.vue";
import { inPoint, outPoint } from "../../composables/board/canvasGeometry";
import type { Lane } from "../../composables/blueprint";
import type { Point, Step } from "../../composables/usePlatformDraft";

export interface CanvasItem {
  step: Step;
  at: Point;
}

const props = withDefaults(
  defineProps<{
    items: CanvasItem[];
    links: Link[];
    /** Classes for an arrow: "fit", "misfit", "on-path", "offered", "faint", "selected". */
    linkClass: (l: Link) => string;
    editable?: boolean;
    selected?: string | null;
    markOf?: (id: string) => Mark;
    badgeOf?: (id: string) => string | undefined;
    inputStateOf?: (id: string) => InputState;
    viaOf?: (id: string) => string | undefined;
    connectingFrom?: string | null;
    drawing?: { from: Point; to: Point } | null;
    lanesOf?: (l: Link) => Lane[] | undefined;
    /** Which arrows a click selects; on the board, all of them. */
    linkClickable?: (l: Link) => boolean;
    width: number;
    height: number;
  }>(),
  { editable: false, selected: null, connectingFrom: null, drawing: null },
);

const emit = defineEmits<{
  pick: [id: string];
  remove: [id: string];
  move: [id: string, to: Point];
  startConnect: [id: string, pressed: boolean];
  endConnect: [id: string];
  selectLink: [l: Link];
}>();

const byId = (id: string) => props.items.find((i) => i.step.node.id === id);
const outAt = (id: string) => {
  const i = byId(id);
  return i && outPoint(i.at, i.step.manifest);
};
const inAt = (id: string) => {
  const i = byId(id);
  return i && inPoint(i.at, i.step.manifest);
};


</script>

<template>
  <div class="view" :style="{ width: `${width}px`, height: `${height}px` }">
    <CanvasLinks
      :links="links"
      :out-at="outAt"
      :in-at="inAt"
      :link-class="linkClass"
      :drawing="drawing"
      :width="width"
      :height="height"
      :clickable="linkClickable ?? (() => editable)"
      :lanes-of="lanesOf"
      @select="emit('selectLink', $event)"
    />
    <CanvasBlock
      v-for="i in items"
      :key="i.step.node.id"
      :step="i.step"
      :at="i.at"
      :editable="editable"
      :selected="i.step.node.id === selected"
      :mark="markOf?.(i.step.node.id) ?? null"
      :badge="badgeOf?.(i.step.node.id)"
      :has-input="!!i.step.manifest?.inputs?.length"
      :has-output="!!i.step.manifest?.outputs?.length"
      :input-state="inputStateOf?.(i.step.node.id) ?? null"
      :via="viaOf?.(i.step.node.id)"
      :connecting-from="connectingFrom === i.step.node.id"
      @select="emit('pick', i.step.node.id)"
      @remove="emit('remove', i.step.node.id)"
      @move="emit('move', i.step.node.id, $event)"
      @start-connect="(pressed) => emit('startConnect', i.step.node.id, pressed)"
      @end-connect="emit('endConnect', i.step.node.id)"
    />
    <slot :out-at="outAt" :in-at="inAt" />
  </div>
</template>

<style scoped>
.view {
  position: relative;
}
</style>
