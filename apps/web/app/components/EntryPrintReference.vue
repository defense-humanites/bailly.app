<script setup lang="ts">
  import { entryCitation, type CitedEntry } from "~/utils/citation";

  const props = defineProps<{
    /** The entry printed (homonyms: their common word). */
    entry: CitedEntry;
    /** The data's version (the API's). */
    version?: string;
  }>();

  /** The day of consultation: the reader's, the day the page is printed. */
  const accessed = shallowRef(new Date());
  useEventListener("beforeprint", () => {
    accessed.value = new Date();
  });

  const reference = computed(() => entryCitation("note", props.entry, "apa", { version: props.version, accessed: accessed.value }));
</script>

<!--
  At the end of an entry's page, on paper only: where it comes from, the
  reference in full of the citation's window (cf. `EntryCitation`, « Note
  complète »). In the browser only: the date is the reader's.
-->
<template>
  <!-- Our own reference (its lemma escaped, cf. `utils/citation.ts`). -->
  <!-- eslint-disable vue/no-v-html -->
  <p
    data-print-reference
    class="mt-6 hidden border-t border-default pt-3 font-serif text-sm text-muted print:block print:break-inside-avoid"
    v-html="reference.html"
  />
  <!-- eslint-enable vue/no-v-html -->
</template>
