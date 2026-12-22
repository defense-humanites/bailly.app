<script setup lang="ts">
  const props = defineProps<{
    /** The page's sections: their titles' ids, which the links lead to. */
    sections: { id: string; title: string }[];
  }>();

  const { currentId, follow } = useCurrentSection(() => props.sections.map(({ id }) => id), { anchors: true });
</script>

<!--
  From `xl`, a page's table of contents on the column's right (where it
  leaves room), for the whole height of its positioned parent (from the
  content down: the title and its line, a block of their own, have nothing
  beside them), sticky under the header: links to the sections, the one in
  view marked, in neutral colors (as the ambiguous forms' headwords, cf.
  `forme`); below them, what the page adds (the slot). Below `xl`, none: the
  page reads from top to bottom.
-->
<template>
  <div class="absolute start-full top-0 ms-12 hidden h-full w-56 xl:block print:hidden">
    <div class="sticky top-[calc(var(--header-bottom)+1.5rem)]">
      <nav aria-labelledby="sommaire">
        <p
          id="sommaire"
          class="mb-2 px-2.5 text-xs font-semibold uppercase tracking-wide text-muted"
        >
          Sommaire
        </p>
        <ul class="space-y-1">
          <li
            v-for="{ id, title } in sections"
            :key="id"
          >
            <NuxtLink
              :to="{ hash: `#${id}` }"
              :aria-current="currentId === id ? 'location' : undefined"
              class="block truncate rounded-md px-2.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-(--ui-border-inverted)"
              :class="currentId === id ? 'bg-(--app-page-active) font-semibold text-highlighted' : 'text-muted hover:bg-(--app-page-hover) hover:text-highlighted'"
              @click="follow(id)"
            >{{ title }}</NuxtLink>
          </li>
        </ul>
      </nav>
      <slot />
    </div>
  </div>
</template>
