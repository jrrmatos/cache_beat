<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
// Lock the document: only the app's own scroll containers may scroll
useHead({
  htmlAttrs: { class: 'h-full overflow-hidden overscroll-none bg-zinc-950' },
  bodyAttrs: { class: 'h-full overflow-hidden overscroll-none' },
})
</script>
