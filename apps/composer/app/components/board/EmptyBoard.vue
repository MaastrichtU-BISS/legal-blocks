<!-- An empty board says how to start. It sits over the empty canvas, which
     stays underneath to be dropped onto (DESIGN.md: centred headline,
     guidance, a shortcut hint). -->

<template>
  <div class="empty-state">
    <h3>Nothing on the board yet</h3>
    <p>
      Drag blocks here from the left and put them wherever you like. Connect two by dragging from the dot on
      the right of one to the dot on the left of the other, or click one dot, then the other. Or start from a
      blueprint.
    </p>
    <p class="muted small">Tip: select a block in the list and press <kbd>Enter</kbd> to add it.</p>
  </div>
</template>

<style scoped>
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
</style>
