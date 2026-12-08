<script setup lang="ts">
// The board: a canvas where blocks stay where they are dropped, and the person
// connects them by clicking an output dot, then an input dot, or by pressing
// on the output dot and letting go on the input dot. Either way the arrow's
// tip follows the pointer until it lands.
//
// It is meant to feel like a game with pieces rather than a form. Nothing is
// refused here. While a connection is being drawn, the inputs that would take
// it light up, and those that would through an adapter say which. A link that
// does not fit is drawn dashed with a hint beside it and a button that puts
// the adapter in between. Export is what insists (see `missing`).

import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { Link, Manifest } from "@legal-blocks/manifest";
import { inputOf } from "@legal-blocks/manifest";
import type { InputState } from "./CanvasBlock.vue";
import CanvasView, { type CanvasItem } from "./CanvasView.vue";
import { CARD_H, CARD_W, heightOf, inPoint, outPoint } from "../composables/canvasGeometry";
import { useBoardDrag } from "../composables/useBoardDrag";
import type { Point, Step } from "../composables/usePlatformDraft";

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

const { dragged, end } = useBoardDrag();
const canvas = ref<HTMLElement | null>(null);
const board = ref<HTMLElement | null>(null);
const over = ref(false);
const connecting = ref<string | null>(null);
const pointer = ref<Point>({ x: 0, y: 0 });
const selectedLink = ref<Link | null>(null);

const signIn: Step = {
  node: { id: "sign-in", module: "sign-in", label: "Sign-in" },
  manifest: { id: "sign-in", name: "Sign-in", icon: "user" } as Step["manifest"],
};

/** Everything on the board as the canvas draws it, Sign-in included. */
const items = computed<CanvasItem[]>(() => [
  ...(props.login ? [{ step: signIn, at: props.signInAt }] : []),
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

/** The canvas grows with what is on it, and is never smaller than the board. */
const size = computed(() => {
  const points = items.value.map((i) => ({ x: i.at.x, y: i.at.y + heightOf(i.step.manifest) - CARD_H }));
  return {
    // The board's padding is 16px a side; the canvas fills what is inside it.
    width: Math.max(...points.map((p) => p.x + CARD_W + 200), (board.value?.clientWidth ?? 800) - 32),
    height: Math.max(...points.map((p) => p.y + CARD_H + 160), (board.value?.clientHeight ?? 500) - 32),
  };
});

function toCanvas(e: { clientX: number; clientY: number }): Point {
  const r = canvas.value!.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// --- dropping blocks from the palette --------------------------------------

function onDragOver(e: DragEvent) {
  if (!dragged.value) return;
  e.preventDefault();
  over.value = true;
}

function onDragLeave(e: DragEvent) {
  if (!board.value?.contains(e.relatedTarget as Node | null)) over.value = false;
}

function onDrop(e: DragEvent) {
  const what = dragged.value;
  if (!what) return;
  e.preventDefault();
  const p = toCanvas(e);
  const at = { x: p.x - CARD_W / 2, y: p.y - CARD_H / 2 };
  if (what.from === "sign-in") emit("addLogin", at);
  else emit("insert", what.moduleId, at);
  over.value = false;
  end();
}

// --- connecting --------------------------------------------------------------

/** Past this many pixels a press on an output dot is a drag, not a click. */
const DRAG = 4;

function startConnect(id: string, pressed: boolean) {
  selectedLink.value = null;
  if (connecting.value === id) {
    connecting.value = null;
    return;
  }
  connecting.value = id;
  // The arrow starts at the dot, not wherever the pointer last was.
  pointer.value = outAt(id) ?? pointer.value;
  if (pressed) followPress(id);
}

/**
 * Pressed on an output dot: if the pointer then travels, letting go over an
 * input dot connects, and anywhere else lets the connection go. A press that
 * does not travel is a click, and the next click on an input finishes it.
 */
function followPress(id: string) {
  let start: Point | null = null;
  let dragged = false;
  const onMove = (e: PointerEvent) => {
    start ??= { x: e.clientX, y: e.clientY };
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG) dragged = true;
    pointer.value = toCanvas(e);
  };
  const onUp = (e: PointerEvent) => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    if (!dragged) return;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-input-of]");
    if (target && connecting.value === id) endConnect(target.dataset.inputOf!);
    else connecting.value = null;
    // Letting go on another element ends in a click on the canvas; it would
    // only clear what is already cleared.
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
}

function endConnect(id: string) {
  if (!connecting.value || connecting.value === id) return;
  emit("connect", connecting.value, id);
  connecting.value = null;
}

function inputState(id: string): InputState {
  if (!connecting.value || connecting.value === id) return null;
  if (!inputOf(props.steps.find((s) => s.node.id === id)?.manifest)) return "off";
  if (props.fits({ from: connecting.value, to: id })) return "fits";
  return props.adaptersFor(connecting.value, id).length ? "via" : "off";
}

function onPointerMove(e: PointerEvent) {
  if (connecting.value) pointer.value = toCanvas(e);
}

function onCanvasClick() {
  connecting.value = null;
  selectedLink.value = null;
}

function onKey(e: KeyboardEvent) {
  const typing = (e.target as HTMLElement | null)?.closest("input, textarea, select");
  if (typing) return;
  if (e.key === "Escape") {
    connecting.value = null;
    selectedLink.value = null;
  }
  if ((e.key === "Delete" || e.key === "Backspace") && selectedLink.value) {
    emit("disconnect", selectedLink.value);
    selectedLink.value = null;
    e.preventDefault();
  }
}

onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));

const drawing = computed(() => {
  const from = connecting.value && outAt(connecting.value);
  return from ? { from, to: pointer.value } : null;
});

/** Where a link's hint goes: the middle of its curve. */
function midOf(l: Link): Point | undefined {
  const a = outAt(l.from);
  const b = inAt(l.to);
  return a && b && { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

const nameOf = (id: string) => props.steps.find((s) => s.node.id === id)?.node.label ?? id;
const misfits = computed(() => props.links.filter((l) => !props.fits(l)));

const same = (a: Link | null, b: Link) => !!a && a.from === b.from && a.to === b.to;
function linkClass(l: Link): string {
  return `${props.fits(l) ? "fit" : "misfit"}${same(selectedLink.value, l) ? " selected" : ""}`;
}

function viaOf(id: string): string | undefined {
  return connecting.value ? props.adaptersFor(connecting.value, id)[0]?.name : undefined;
}

// Sign-in is on the canvas like a block, but it is the pipeline's login flag.
function onPick(id: string) {
  if (id !== "sign-in") emit("select", id);
}
function onMove(id: string, to: Point) {
  if (id === "sign-in") emit("moveLogin", to);
  else emit("move", id, to);
}
function onRemove(id: string) {
  if (id === "sign-in") emit("removeLogin");
  else emit("remove", id);
}
</script>

<template>
  <section
    ref="board"
    class="board"
    :class="{ over: over && dragged, connecting: !!connecting }"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <p v-if="(steps.length || login) && !connecting" class="kind" :class="{ test: !login }">
      <template v-if="login">Everyone signs in, so this is ready to host for real people.</template>
      <template v-else>
        No Sign-in: this exports a test platform where anyone can act as anyone. Add Sign-in before
        hosting it for real people.
      </template>
    </p>
    <p v-if="connecting" class="kind connect-hint" role="status">
      Connecting from {{ nameOf(connecting) }}: let go on, or click, a lit input. Escape cancels.
    </p>

    <div v-if="steps.length === 0 && !login" class="empty-state">
      <h3>Nothing on the board yet</h3>
      <p>
        Drag blocks here from the left and put them wherever you like. Connect two by dragging from
        the dot on the right of one to the dot on the left of the other, or click one dot, then the
        other. Or start from a blueprint.
      </p>
      <p class="muted small">Tip: select a block in the list and press <kbd>Enter</kbd> to add it.</p>
    </div>

    <div ref="canvas" class="canvas" @pointermove="onPointerMove" @click="onCanvasClick">
      <CanvasView
        :items="items"
        :links="links"
        :link-class="linkClass"
        editable
        :selected="selected"
        :input-state-of="inputState"
        :via-of="viaOf"
        :connecting-from="connecting"
        :drawing="drawing"
        :width="size.width"
        :height="size.height"
        @pick="onPick"
        @move="onMove"
        @remove="onRemove"
        @start-connect="startConnect"
        @end-connect="endConnect"
        @select-link="(l) => { selectedLink = l; connecting = null; }"
      >
        <!-- A link that does not fit says so where it is, and offers the fix. -->
        <div
          v-for="l in misfits"
          :key="`hint-${l.from}-${l.to}`"
          class="hint"
          :style="{ left: `${midOf(l)?.x}px`, top: `${midOf(l)?.y}px` }"
          @click.stop
        >
          <span>{{ nameOf(l.from) }} cannot feed {{ nameOf(l.to) }} directly.</span>
          <button
            v-for="a in adaptersFor(l.from, l.to).slice(0, 1)"
            :key="a.id"
            type="button"
            class="fix"
            @click="emit('insertBetween', l, a)"
          >
            Put {{ a.name }} in between
          </button>
          <button type="button" class="drop" title="Remove this connection" @click="emit('disconnect', l)">×</button>
        </div>

        <div
          v-if="selectedLink && fits(selectedLink) && midOf(selectedLink)"
          class="hint selected-link"
          :style="{ left: `${midOf(selectedLink)!.x}px`, top: `${midOf(selectedLink)!.y}px` }"
          @click.stop
        >
          <button type="button" class="drop" @click="emit('disconnect', selectedLink!); selectedLink = null">
            Remove connection
          </button>
        </div>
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

.kind {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  margin: 0 0 var(--space-sm);
  font-size: 13px;
  color: var(--muted);
}

/* No Sign-in: said plainly, marked like the platform's own test-mode banner. */
.kind.test {
  padding-left: var(--space-sm);
  border-left: 3px solid var(--warning);
  color: var(--ink);
}

/* Floats, so the canvas does not shift under the pointer mid-connection. */
.connect-hint {
  position: sticky;
  top: 0;
  left: 0;
  z-index: 4;
  height: 0;
  margin: 0;
  overflow: visible;
  color: var(--ink);
}

/* DESIGN.md: centred headline, guidance, a shortcut hint. */
/* Over the (empty) canvas, so the canvas is there to drop onto. */
.empty-state {
  position: absolute;
  left: 50%;
  top: 30%;
  transform: translateX(-50%);
  width: min(28rem, 90%);
  text-align: center;
  line-height: 1.5;
  pointer-events: none;
}

.empty-state h3 {
  font-family: var(--font-display);
  font-size: 1.25rem;
  margin: 0 0 var(--space-sm);
}

.empty-state p {
  margin: 0 0 var(--space-sm);
  color: var(--muted);
}

.small {
  font-size: 0.85rem;
}

.hint {
  position: absolute;
  z-index: 3;
  transform: translate(-50%, -50%);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
  width: max-content;
  max-width: 17rem;
  padding: var(--space-xs) var(--space-sm);
  border: 1px solid var(--rule);
  border-radius: var(--radius-sm);
  background: var(--surface);
  box-shadow: 0 1px 2px var(--shadow-soft);
  font-size: 12px;
  line-height: 1.35;
  color: var(--ink);
}

.hint > span {
  flex: 1 1 100%;
}

.hint .fix {
  flex: none;
  padding: 2px 8px;
  border: 1px solid var(--accent-interactive);
  border-radius: var(--radius-sm);
  background: var(--accent-interactive);
  color: var(--on-accent);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.hint .drop {
  flex: none;
  padding: 0 6px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--muted);
  font: inherit;
  cursor: pointer;
}

.hint .drop:hover {
  color: var(--danger);
}

.selected-link .drop {
  border-color: var(--rule);
  color: var(--ink);
}
</style>
