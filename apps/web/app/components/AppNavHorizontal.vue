<script setup lang="ts">
  import { FEATURES } from "#shared/utils/features";
  import type { HeaderLink } from "~/components/AppHeader.vue";

  defineProps<{
    items: HeaderLink[];
  }>();

  /**
   * Below `xl`, the menu only shows its icons: their labels are then shown in
   * tooltips (and remain the links' accessible names).
   * @remarks The tooltips are disabled rather than removed from `xl` (cf.
   * `useButtonLabels`), and set once the page is hydrated only (cf. the
   * template): useless before, they cost much to render on the server.
   */
  const showLabels = useButtonLabels();

  const { y } = usePageScroll();

  /**
   * Whether the content scrolls under the header (its border then appears).
   */
  const scrolled = computed((): boolean => y.value > 0);

  /**
   * On a page whose top is a cover (`headerCover` in its meta: the about
   * page's hero), the header's items are hidden (transparent) while the page
   * is at its top, the header keeping its height and background (which frame
   * the cover). They fade in as the page scrolls, over its first
   * `COVER_REVEAL` pixels (the opacity follows the scroll, its transition
   * smoothing a wheel's steps), and show meanwhile when hovered, focused
   * (e.g. with the keyboard, or by the page's « Chercher un mot ») or while
   * one of their panels is open (the results, the history, the search
   * options: `aria-expanded`). Hovered, once the pointer has been seen out of
   * the header since the page was reached (`coverHoverArmed`): reached from
   * the header's menu, the pointer still on it, the cover shows. Only from
   * `md` (on one row) and with a fine pointer: the two rows' header, and a
   * touch screen, which can't reveal it by hovering, always show them.
   * Rendered so by the server (the page opens at its top; the conditions are
   * media queries): no flash.
   */
  const COVER_REVEAL = 128;
  const route = useRoute();

  /**
   * The menus' markup and classes are those of Nuxt UI's navigation menus
   * (horizontal), written out: their components (Reka UI's navigation menu,
   * collections, tooltips) were the most expensive part of the pages'
   * server render (cf. `audit-rendu-serveur.md`). Without them, no arrow
   * keys between the links: the tab key, as for any links.
   */
  const NAV = "relative flex items-center justify-between gap-1.5 [&>div]:min-w-0";
  const LIST = "isolate flex min-w-0 items-center";
  const ITEM = "min-w-0 py-2 md:py-0";
  /** The current page's link (exactly: as Nuxt UI's menu did). */
  const isCurrent = (to: string): boolean => route.path === to;
  const header = useTemplateRef<HTMLElement>("header");
  const coverHoverArmed = ref(false);
  watch(() => route.path, () => coverHoverArmed.value = false);
  useEventListener(import.meta.client ? document : undefined, "pointermove", (event: PointerEvent) => {
    if (!coverHoverArmed.value && !header.value?.contains(event.target as Node)) coverHoverArmed.value = true;
  }, { passive: true });
  useEventListener(header, "pointerleave", () => coverHoverArmed.value = true);

  const coverOpacity = computed((): number | null => {
    if (route.meta.headerCover !== true) return null;
    const opacity = Math.min(1, Math.max(0, y.value) / COVER_REVEAL);
    return opacity < 1 ? opacity : null;
  });

  /** The search bar's place: the second row below `md`, the middle track from `md`. */
  const SEARCH_BAR = "col-span-2 row-start-2 w-full md:col-span-1 md:col-start-2 md:row-start-1 md:max-w-(--search-width) md:justify-self-center lg:justify-self-start";

  /**
   * A bar stuck under the header draws the border under both.
   */
  const extended = useHeaderExtended();
</script>

<template>
  <!--
    Below `md`, two rows: the title and the menu, then the search bar. From
    `md`, a single row. The header is fixed at the top, the pages scrolling
    under it in their own box (cf. `usePageScroller`), as on the former
    application: the window never scrolls. Below `md`, the title row used to
    scroll away with the page and slide back when scrolling up: to bring
    back if it can be done without scrolling the window. The header keeps the
    room of the pages' scrollbar (`scrollbar-gutter`, hence `overflow-hidden`,
    nothing overflowing it): both are as wide, on the same grid.
    The single row's content is at most `--header-max-width` wide, on a grid shared
    with the single-column layout (whose column thus lies under the search
    bar): fixed tracks for the title and the menu, the search bar taking the
    space left up to `--search-width`, a little wider than the column under it
    (cf. `grid-cols-header` and `--search-overhang`).
    The header is anchored (top and sides), on an opaque background:
    the content doesn't show around it. Its bottom border only appears once
    the content scrolls under it.
  -->
  <header
    ref="header"
    class="group/header fixed inset-x-0 top-0 z-[99] overflow-hidden border-b [scrollbar-gutter:stable] bg-bar transition-[border-color] duration-300 ease-out motion-reduce:transition-none print:hidden md:h-(--header-height) md:px-safe-6"
    :class="[scrolled && !extended ? 'border-default' : 'border-transparent']"
  >
    <nav
      class="grid grid-cols-[1fr_auto] items-center gap-x-3 pb-2 transition-opacity duration-150 ease-out max-md:px-safe-2 motion-reduce:transition-none md:mx-auto md:grid-cols-header md:h-full md:w-full md:max-w-(--header-max-width) md:pb-0"
      :class="coverOpacity !== null && [
        'md:pointer-fine:opacity-(--cover-opacity) md:pointer-fine:focus-within:opacity-100 md:pointer-fine:has-[[aria-expanded=true]]:opacity-100',
        coverHoverArmed && 'md:pointer-fine:group-hover/header:opacity-100',
        // Not clickable while invisible (but when hovered, or focused).
        coverOpacity === 0 && 'md:pointer-fine:pointer-events-none md:pointer-fine:focus-within:pointer-events-auto md:pointer-fine:has-[[aria-expanded=true]]:pointer-events-auto',
        coverOpacity === 0 && coverHoverArmed && 'md:pointer-fine:group-hover/header:pointer-events-auto',
      ]"
      :style="coverOpacity !== null ? { '--cover-opacity': coverOpacity } : undefined"
    >
      <!--
        The title is a menu link as well: same padding as the menu (without
        its hover background), so that it lines up with the search bar as the
        menu does, and as high as the menu links whatever its font size
        (`py-1.5`, `md:py-0.5`). The logo keeps its size at every width
        (`max-w-none`, its label not clipped): the title's track, a little
        narrower from `lg`, would shrink it.
        From `md`, the menus' items lose their vertical padding (`py-2`), which
        would make the row higher than the header and push it down.
      -->
      <nav
        aria-label="Accueil"
        :class="NAV"
      >
        <div class="relative">
          <ul :class="LIST">
            <li :class="ITEM">
              <!--
                Never shown as the current page (no `aria-current`): a
                custom link, its attributes set here.
              -->
              <NuxtLink
                v-slot="{ href, navigate }"
                to="/"
                custom
              >
                <a
                  :href="href ?? '/'"
                  data-slot="link"
                  class="group relative flex w-full cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-muted transition-colors select-none before:absolute before:inset-x-px before:inset-y-0 before:z-[-1] before:rounded-md before:outline-primary/25 before:transition-colors hover:text-highlighted focus:outline-none focus-visible:outline-none focus-visible:before:outline-3 md:py-0.5"
                  @click="navigate"
                >
                  <span
                    data-slot="linkLabel"
                    class="truncate overflow-visible"
                  >
                    <img
                      src="../assets/images/bailly-app-light.svg"
                      alt="Bailly.app"
                      class="h-7 w-auto max-w-none dark:hidden"
                    >
                    <img
                      src="../assets/images/bailly-app-dark.svg"
                      alt="Bailly.app"
                      class="h-7 w-auto max-w-none hidden dark:block"
                    >
                  </span>
                </a>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </nav>
      <!--
        The search bar is interactive once the page is hydrated, mounted
        first in a task of its own (cf. `DeferredClientOnly`); before, and
        on the server, its markup alone, much lighter to render (cf.
        `SearchBarStatic`).
      -->
      <DeferredClientOnly>
        <SearchBar :class="SEARCH_BAR" />
        <template #fallback>
          <SearchBarStatic :class="SEARCH_BAR" />
        </template>
      </DeferredClientOnly>
      <!--
        The menu; on mobile, on the home page only, cotillons and a heart
        first lead to the news and the donation (the page's own buttons are
        left out there, for room), once offered (cf. `FEATURES`).
      -->
      <div class="flex items-center md:col-start-3 md:row-start-1 md:justify-self-end">
        <UButton
          v-if="FEATURES.newsLinks && route.path === '/'"
          :to="encodeURI('/nouveautés')"
          icon="i-lucide-party-popper"
          color="secondary"
          variant="ghost"
          aria-label="Nouveautés"
          class="p-2.5 md:hidden"
          :ui="{ leadingIcon: 'size-5' }"
        />
        <UButton
          v-if="FEATURES.donations && route.path === '/'"
          to="/soutenir"
          icon="i-lucide-heart"
          color="primary"
          variant="ghost"
          aria-label="Nous soutenir"
          class="p-2.5 md:hidden"
          :ui="{ leadingIcon: 'size-5' }"
        />
        <nav :class="[NAV, 'header-menu']">
          <div class="relative">
            <ul :class="LIST">
              <li
                v-for="item in items"
                :key="item.to"
                :class="ITEM"
              >
                <DeferredClientOnly :priority="2">
                  <UTooltip
                    :text="item.label"
                    :disabled="showLabels"
                  >
                    <AppHeaderLink
                      :item="item"
                      :current="isCurrent(item.to)"
                    />
                  </UTooltip>
                  <template #fallback>
                    <AppHeaderLink
                      :item="item"
                      :current="isCurrent(item.to)"
                    />
                  </template>
                </DeferredClientOnly>
              </li>
            </ul>
          </div>
        </nav>
      </div>
    </nav>
  </header>
</template>
