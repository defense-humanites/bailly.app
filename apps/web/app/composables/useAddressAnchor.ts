import { isNavigationFailure, NavigationFailureType } from "vue-router";
import { markQuietAnchor } from "~/utils/quietAnchor";

/**
 * Gives the address the anchor of what is being read (a section, a
 * homonym), or none, as the page scrolls: replaced through the router (not
 * added to the history; the router kept in step, so that a link to that
 * anchor still scrolls to it later), without scrolling to it (cf.
 * `takeQuietAnchor`, `router.options.ts`). Not once the page is being left,
 * though it still shows (and scrolls) while the next one loads: replacing
 * the address would cancel the navigation, or give the next page's address
 * this one's anchor.
 * @returns A function giving the address an anchor (`id`), or none.
 */
export function useAddressAnchor(): (id: string | undefined) => void {
  // The router's current route (a page's own, `useRoute`, may lag).
  const router = useRouter();

  let leaving = false;
  const stops = [
    router.beforeEach((to, from) => {
      leaving = to.path !== from.path;
    }),
    // Not left after all (but if another navigation took over).
    router.afterEach((_to, _from, failure) => {
      if (failure && !isNavigationFailure(failure, NavigationFailureType.cancelled)) leaving = false;
    }),
    router.onError(() => {
      leaving = false;
    }),
  ];
  onScopeDispose(() => {
    for (const stop of stops) stop();
  });

  return (id) => {
    if (leaving) return;
    const hash = id ? `#${id}` : "";
    const { path, query, hash: current } = router.currentRoute.value;
    if (current === hash) return;
    const unmark = markQuietAnchor(hash);
    // Cleared after the router's scroll behavior (called just after the
    // navigation), should it not have been (e.g. a navigation aborted).
    void router.replace({ path, query, hash }).finally(() => setTimeout(unmark));
  };
}
