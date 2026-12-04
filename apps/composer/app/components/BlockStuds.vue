<script setup lang="ts">
// The little bumps along one edge of a block, in its colour. Output studs are
// solid; input studs are hollow, like the socket a stud fits into.

defineProps<{
  side: "top" | "bottom" | "left" | "right";
  /** Fractions along the edge. */
  at: number[];
  kind: "in" | "out";
}>();
</script>

<template>
  <span
    v-for="f in at"
    :key="f"
    class="stud"
    :class="[side, kind]"
    :style="side === 'top' || side === 'bottom' ? { left: `${f * 100}%` } : { top: `${f * 100}%` }"
    aria-hidden="true"
  />
</template>

<style scoped>
.stud {
  position: absolute;
  box-sizing: border-box;
  border: 2px solid var(--block);
  background: var(--block);
  pointer-events: none;
}

.stud.in {
  background: var(--ground);
}

.stud.top,
.stud.bottom {
  width: 14px;
  height: 6px;
  translate: -50% 0;
}

.stud.top {
  bottom: 100%;
  border-radius: 3px 3px 0 0;
  border-bottom: 0;
}

.stud.bottom {
  top: 100%;
  border-radius: 0 0 3px 3px;
  border-top: 0;
}

/* Along a short adapter the studs get shorter, so four still fit. */
.stud.left,
.stud.right {
  width: 6px;
  height: min(12px, 12%);
  translate: 0 -50%;
}

.stud.left {
  right: 100%;
  border-radius: 3px 0 0 3px;
  border-right: 0;
}

.stud.right {
  left: 100%;
  border-radius: 0 3px 3px 0;
  border-left: 0;
}
</style>
