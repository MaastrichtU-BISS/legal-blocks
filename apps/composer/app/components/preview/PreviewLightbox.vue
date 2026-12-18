<script setup lang="ts">
// One lightbox for every block: show() opens it on a block's first screenshot.

import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { LightGallery, type LgGalleryItem } from "@lightgallery/vue";
import Pager from "@lightgallery/vue/plugins/pager";
import { previewsOf, type Preview } from "../../composables/blockPreviews";

const plugins = [Pager];
/** Room under the picture, in px. Left to itself the library measures the
    caption but not the dots below it, and the picture covers the name. */
const CAPTION_HEIGHT = 88;
const isOpen = ref(false);
const index = ref(0);
const blockName = ref("");
const previews = ref<Preview[]>([]);
const slides = computed<LgGalleryItem[]>(() => previews.value.map((p) => ({ ...p, caption: blockName.value })));
const shows = computed(() => previews.value[index.value]?.alt);

function show(id: string, name: string) {
  blockName.value = name;
  index.value = 0;
  previews.value = previewsOf(id);
  isOpen.value = true;
}
defineExpose({ show });

function closeOnEmptySpace(event: MouseEvent) {
  if (!isOpen.value || !(event.target instanceof Element)) return;

  const container = event.target.closest(".lg-container");
  if (!container) return;

  if (event.target.closest(".lg-prev, .lg-next, .lg-close, .lg-counter, .lg-components")) {
    return;
  }

  const image = container.querySelector<HTMLImageElement>(".lg-current .lg-image");
  if (!image) return;

  const { top } = image.getBoundingClientRect();
  if (event.clientY < top) {
    isOpen.value = false;
  }
}

onMounted(() => document.addEventListener("click", closeOnEmptySpace));
onBeforeUnmount(() => document.removeEventListener("click", closeOnEmptySpace));
</script>

<template>
  <LightGallery
    v-model:open="isOpen"
    v-model:index="index"
    :slides="slides"
    :plugins="plugins"
    :default-caption-height="CAPTION_HEIGHT"
    :download="false"
    :enable-drag="false"
    :enable-swipe="false"
    :swipe-to-close="false"
    :close-on-tap="false"
  >
    <template #caption>
      <span class="preview-name">{{ blockName }}</span>
      <span class="preview-shows">{{ shows }}</span>
    </template>
  </LightGallery>
</template>

<style scoped>
/* The lightbox is teleported to <body>, outside this component, so its
   caption is styled with :global. */
:global(.lg-backdrop) {
  background-color: rgba(0, 0, 0, 0.55) !important;
}

/* Screenshots are only looked at: the arrows and dots move between them. No
   native image drag, and no thumbnail popover over the dots. */
:global(.lg-outer .lg-image) {
  -webkit-user-drag: none;
  user-select: none;
}

:global(.lg-outer .lg-pager-thumb-cont) {
  display: none;
}

/* A forgiving hit area: an invisible ring around each arrow belongs to the
   button, so a click near it counts. */
:global(.lg-outer .lg-prev),
:global(.lg-outer .lg-next) {
  background-color: transparent;
}

:global(.lg-outer .lg-prev),
:global(.lg-outer .lg-next),
:global(.lg-outer .lg-close),
:global(.lg-outer .lg-prev:hover),
:global(.lg-outer .lg-next:hover),
:global(.lg-outer .lg-close:hover),
:global(.lg-outer .lg-prev:focus),
:global(.lg-outer .lg-next:focus),
:global(.lg-outer .lg-close:focus),
:global(.lg-outer .lg-prev:active),
:global(.lg-outer .lg-next:active),
:global(.lg-outer .lg-close:active),
:global(.lg-outer .lg-counter) {
  color: #fff !important;
}

:global(.lg-outer .lg-prev::before),
:global(.lg-outer .lg-next::before) {
  content: "";
  position: absolute;
  inset: -200px -70px;
}

:global(.lg-outer .lg-prev.disabled::before),
:global(.lg-outer .lg-next.disabled::before) {
  display: none;
}

:global(.preview-name) {
  display: block;
  font-family: var(--font-body);
  font-size: 16px;
  font-weight: 600;
}

:global(.preview-shows) {
  display: block;
  margin-top: 2px;
  font-family: var(--font-body);
  font-size: 14px;
  line-height: 1.4;
}
</style>
