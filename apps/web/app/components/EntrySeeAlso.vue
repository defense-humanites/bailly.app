<script setup lang="ts">
  import { NUMERALS_PATH, numeralsSection } from "~/utils/greekNumerals";

  const props = defineProps<{
    /** The entry's URI. */
    uri: string;
  }>();

  const section = computed(() => numeralsSection(props.uri));
</script>

<!--
  Under an entry's card (not in it: this is the application's, not the
  dictionary's), the page that tells more about its word: the numerals', for
  a number's name or a letter. The way back to it, too, from its links.
-->
<template>
  <p
    v-if="section"
    class="mt-4 text-sm text-muted print:hidden"
  >
    Voir aussi&nbsp;: <NuxtLink
      :to="{ path: NUMERALS_PATH, hash: section.hash }"
      class="link"
    >{{ section.title }}</NuxtLink>
  </p>
</template>
