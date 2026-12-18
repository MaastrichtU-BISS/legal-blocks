<script setup lang="ts">
// The pictures behind the manifest's `icon` names, and a few for the composer's
// own buttons.
//
// The vocabulary lives here and the choice lives in each manifest, which is the
// only arrangement that keeps module names out of composer code: this file
// knows what "upload" looks like, not which module is the uploader.
//
// Drawn inline rather than pulled from an icon package. There are a
// dozen of them, they rarely change, and a dependency that ships two thousand
// glyphs to deliver those is a poor trade in a bundle somebody downloads to design one platform.

defineProps<{ name?: string; size?: number }>();
</script>

<template>
  <svg
    :width="size ?? 20"
    :height="size ?? 20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <!-- Files arriving from a machine. -->
    <template v-if="name === 'upload'">
      <path d="M12 16V4" />
      <path d="m7 9 5-5 5 5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </template>

    <!-- A file leaving for the person's machine: Export. -->
    <template v-else-if="name === 'download'">
      <path d="M12 4v12" />
      <path d="m7 11 5 5 5-5" />
      <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </template>

    <!-- Back to the beginning: Start over. -->
    <template v-else-if="name === 'restart'">
      <path d="M4 4v5h5" />
      <path d="M4.6 9A8 8 0 1 1 4 12" />
    </template>

    <!-- Looking something up somewhere else. -->
    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </template>

    <!-- Marking up a text: a highlighted run with a tag on it. -->
    <template v-else-if="name === 'annotate'">
      <path d="M4 7h10" />
      <path d="M4 12h6" />
      <path d="M4 17h8" />
      <rect x="13" y="10" width="8" height="6" rx="1.5" />
    </template>

    <!-- Numbers about the work, rather than the work. -->
    <template v-else-if="name === 'chart'">
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </template>

    <!-- A plan of pieces and the arrows between them: Build from blueprint. -->
    <template v-else-if="name === 'blueprint'">
      <rect x="3" y="4" width="6" height="5" rx="1" />
      <rect x="15" y="4" width="6" height="5" rx="1" />
      <rect x="9" y="15" width="6" height="5" rx="1" />
      <path d="M9 6.5h6" />
      <path d="M6 9v3.5h6V15" />
      <path d="M18 9v3.5h-6" />
    </template>

    <!-- Documents that cite each other. -->
    <template v-else-if="name === 'graph'">
      <circle cx="6" cy="7" r="2.5" />
      <circle cx="18" cy="6" r="2.5" />
      <circle cx="12" cy="18" r="2.5" />
      <path d="M8.2 8.6 10.6 15.8" />
      <path d="M16.3 8 13.4 16" />
      <path d="M8.4 6.6h7.2" />
    </template>

    <!-- Storage: what makes a platform a workspace. -->
    <!-- Out into the world: a globe, for publishing. -->
    <template v-else-if="name === 'publish'">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3a14 14 0 0 1 0 18" />
      <path d="M12 3a14 14 0 0 0 0 18" />
    </template>
    <template v-else-if="name === 'database'">
      <ellipse cx="12" cy="6" rx="7" ry="3" />
      <path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
      <path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3" />
    </template>

    <!-- A person signing in. -->
    <template v-else-if="name === 'user'">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </template>

    <!-- More about a setting, on hover. -->
    <template v-else-if="name === 'info'">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <path d="M12 7.5v.01" />
    </template>

    <!-- Something the composer has no picture for. A shape, not a guess. -->
    <template v-else>
      <rect x="4" y="4" width="16" height="16" rx="3" />
    </template>
  </svg>
</template>
