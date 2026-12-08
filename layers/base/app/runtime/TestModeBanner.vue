<script setup lang="ts">
// Shown on every page of a platform without sign-in.
</script>

<template>
  <p class="banner" role="note">
    <strong>Test mode.</strong> Nobody signs in here, so anyone using it can act as anyone. Fine for
    trying it out or a class demo. Before hosting it for real people, add Sign-in in the composer.
  </p>
</template>

<style scoped>
.banner {
  margin: 0;
  padding: 0.45rem var(--space-md, 1rem);
  background: color-mix(in srgb, var(--warning) 16%, var(--ground));
  border-bottom: 1px solid color-mix(in srgb, var(--warning) 45%, var(--ground));
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 0.875rem;
}
</style>
