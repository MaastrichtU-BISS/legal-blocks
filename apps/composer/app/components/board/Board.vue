<script setup lang="ts">
// The board: a canvas where blocks stay where they are dropped and are
// connected with arrows (useConnecting).
//
// It is meant to feel like a game with pieces rather than a form. Nothing is
// refused here. While an arrow is being drawn, the inputs that would take it
// light up, and those that would through an adapter say which. A link that
// does not fit is drawn dashed with a hint beside it and a button that puts
// the adapter in between. Export is what insists.

import { computed, ref } from "vue";
import type { Link, Manifest } from "@legal-blocks/manifest";
import { inputOf } from "@legal-blocks/manifest";
import { CARD_H, CARD_W, heightOf, inPoint, outPoint } from "../../composables/board/canvasGeometry";
import { isSignIn, signInStep } from "../../composables/board/signIn";
import { useConnecting } from "../../composables/board/useConnecting";
import { usePaletteDrop } from "../../composables/board/usePaletteDrop";
import { useKeys } from "../../composables/useKeys";
import type { Point, Step } from "../../composables/usePlatformDraft";
import BoardNotice from "./BoardNotice.vue";
import type { InputState } from "./CanvasBlock.vue";
import CanvasView, { type CanvasItem } from "./CanvasView.vue";
import EmptyBoard from "./EmptyBoard.vue";
import LinkHint from "./LinkHint.vue";

const props = defineProps<{
  steps: Step[];
  links: Link[];
  selected: string | null;
  login: boolean;
  signInAt: Point;
  fits: (l: Link) => boolean;
  adaptersFor: (from: string, to: string) => Manifest[];
}>();

const emit = defineEmits<{
  insert: [moduleId: string, at: Point];
  move: [id: string, to: Point];
  connect: [from: string, to: string];
  disconnect: [l: Link];
  insertBetween: [l: Link, adapter: Manifest];
  addLogin: [at: Point];
  moveLogin: [to: Point];
  removeLogin: [];
  select: [id: string];
  remove: [id: string];
}>();

const board = ref<HTMLElement | null>(null);
const canvas = ref<HTMLElement | null>(null);

/** Everything on the board as the canvas draws it, Sign-in included. */
const items = computed<CanvasItem[]>(() => [
  ...(props.login ? [{ step: signInStep, at: props.signInAt }] : []),
  ...props.steps.map((s) => ({ step: s, at: s.node.position ?? { x: 0, y: 0 } })),
]);

const itemOf = (id: string) => items.value.find((i) => i.step.node.id === id);
const outAt = (id: string) => {
  const i = itemOf(id);
  return i && outPoint(i.at, i.step.manifest);
};
const inAt = (id: string) => {
  const i = itemOf(id);
  return i && inPoint(i.at, i.step.manifest);
};
const nameOf = (id: string) => props.steps.find((s) => s.node.id === id)?.node.label ?? id;

function toCanvas(e: { clientX: number; clientY: number }): Point {
  const r = canvas.value!.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** The canvas grows with what is on it, and is never smaller than the board. */
const size = computed(() => {
  const corners = items.value.map((i) => ({ x: i.at.x, y: i.at.y + heightOf(i.step.manifest) - CARD_H }));
  // The board's padding is 16px a side; the canvas fills what is inside it.
  return {
    width: Math.max(...corners.map((p) => p.x + CARD_W + 200), (board.value?.clientWidth ?? 800) - 32),
    height: Math.max(...corners.map((p) => p.y + CARD_H + 160), (board.value?.clientHeight ?? 500) - 32),
  };
});

const drop = usePaletteDrop(board, toCanvas, (what, at) =>
  what.from === "sign-in" ? emit("addLogin", at) : emit("insert", what.moduleId, at),
);

const connecting = useConnecting({ outAt, toCanvas, connect: (from, to) => emit("connect", from, to) });
const selectedLink = ref<Link | null>(null);

function startConnect(id: string, pressed: boolean) {
  selectedLink.value = null;
  connecting.start(id, pressed);
}

function selectLink(l: Link) {
  selectedLink.value = l;
  connecting.cancel();
}

function clear() {
  connecting.cancel();
  selectedLink.value = null;
}

function removeSelectedLink(): boolean {
  if (!selectedLink.value) return false;
  emit("disconnect", selectedLink.value);
  selectedLink.value = null;
  return true;
}

useKeys((e) => {
  if (e.key === "Escape") clear();
  // Only swallowed when it removed something, so Backspace still navigates otherwise.
  if ((e.key === "Delete" || e.key === "Backspace") && removeSelectedLink()) e.preventDefault();
});

/** How an input dot looks while an arrow is being drawn. */
function inputState(id: string): InputState {
  const from = connecting.from.value;
  if (!from || from === id) return null;
  if (!inputOf(props.steps.find((s) => s.node.id === id)?.manifest)) return "off";
  if (props.fits({ from, to: id })) return "fits";
  return props.adaptersFor(from, id).length ? "via" : "off";
}

const viaOf = (id: string) => {
  const from = connecting.from.value;
  return from ? props.adaptersFor(from, id)[0]?.name : undefined;
};

const misfits = computed(() => props.links.filter((l) => !props.fits(l)));
const isSelected = (l: Link) => selectedLink.value?.from === l.from && selectedLink.value?.to === l.to;
const linkClass = (l: Link) => `${props.fits(l) ? "fit" : "misfit"}${isSelected(l) ? " selected" : ""}`;

/** Where a link's hint goes: the middle of its curve. */
function midOf(l: Link): Point | undefined {
  const a = outAt(l.from);
  const b = inAt(l.to);
  return a && b && { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

const chosenAt = computed(() => (selectedLink.value && props.fits(selectedLink.value) ? midOf(selectedLink.value) : undefined));

// Sign-in is on the canvas like a block, but it is the design's login flag.
function onPick(id: string) {
  if (!isSignIn(id)) emit("select", id);
}
function onMove(id: string, to: Point) {
  if (isSignIn(id)) emit("moveLogin", to);
  else emit("move", id, to);
}
function onRemove(id: string) {
  if (isSignIn(id)) emit("removeLogin");
  else emit("remove", id);
}
</script>

<template>
  <section
    ref="board"
    class="board"
    :class="{ over: drop.over.value && drop.dragged.value, connecting: !!connecting.from.value }"
    @dragover="drop.onDragOver"
    @dragleave="drop.onDragLeave"
    @drop="drop.onDrop"
  >
    <BoardNotice
      v-if="steps.length || login || connecting.from.value"
      :login="login"
      :connecting-from="connecting.from.value ? nameOf(connecting.from.value) : undefined"
    />
    <EmptyBoard v-if="!steps.length && !login" />

    <div ref="canvas" class="canvas" @pointermove="connecting.follow" @click="clear">
      <CanvasView
        :items="items"
        :links="links"
        :link-class="linkClass"
        editable
        :selected="selected"
        :input-state-of="inputState"
        :via-of="viaOf"
        :connecting-from="connecting.from.value"
        :drawing="connecting.drawing.value"
        :width="size.width"
        :height="size.height"
        @pick="onPick"
        @move="onMove"
        @remove="onRemove"
        @start-connect="startConnect"
        @end-connect="connecting.finish"
        @select-link="selectLink"
      >
        <template v-for="l in misfits" :key="`hint-${l.from}-${l.to}`">
          <LinkHint
            v-if="midOf(l)"
            :at="midOf(l)!"
            :problem="`${nameOf(l.from)} cannot feed ${nameOf(l.to)} directly.`"
            :fix="adaptersFor(l.from, l.to)[0]"
            @insert="(a) => emit('insertBetween', l, a)"
            @remove="emit('disconnect', l)"
          />
        </template>
        <LinkHint v-if="chosenAt" :at="chosenAt" @remove="removeSelectedLink" />
      </CanvasView>
    </div>
  </section>
</template>

<style scoped>
.board {
  position: relative;
  overflow: auto;
  padding: var(--space-md, 1rem);
  outline: 2px dashed transparent;
  outline-offset: -8px;
  border-radius: var(--radius-lg);
}

/* Instant, like focus: a drop target either is one or is not. */
.board.over {
  outline-color: var(--accent-interactive);
}

.canvas {
  position: relative;
}

.board.connecting .canvas {
  cursor: crosshair;
}
</style>
