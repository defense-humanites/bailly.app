<!--
  A single column of at most `--reading-width`: centered below `lg`, with a
  minimal side margin aligned with the search bar on mobile (both clear the
  safe areas, e.g. a landscape notch, the same way, cf. `AppNavHorizontal`).
  From `lg`, on the header's grid (cf. `grid-cols-header`): the column lies
  under the search bar, centered, the bar overhanging it on both sides (it
  starts at the track's start, `--search-width` wide at most: the column is
  offset by half the difference).
  (Below `lg`, both are centered.) It scrolls under the header (cf.
  `PageScroller`). On paper, centered on the page, within its margins
  (`@page`), whatever the width the browser lays it out at.
-->
<template>
  <div>
    <AppHeader />
    <PageScroller class="px-safe-4 pt-6 pb-safe-6 md:px-safe-6 lg:pt-8 lg:pb-safe-12 print:p-0!">
      <div class="mx-auto max-w-(--reading-width) lg:grid lg:max-w-(--header-max-width) lg:grid-cols-header print:block! print:max-w-(--reading-width)!">
        <div class="min-w-0 lg:col-start-2 lg:col-end-3 lg:ms-[calc((min(100%,var(--search-width))-var(--reading-width))/2)] lg:max-w-(--reading-width) print:ms-0!">
          <slot />
        </div>
      </div>
    </PageScroller>
  </div>
</template>
