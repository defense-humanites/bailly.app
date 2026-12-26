/**
 * No links on paper (a PDF would keep them, as links): their addresses taken
 * off while the page prints, given back after. Their look is the style
 * sheet's (the `link` utility, the definitions' links).
 * @param root The part of the page printed.
 */
export function usePrintWithoutLinks(root: Readonly<Ref<HTMLElement | null>>): void {
  useEventListener("beforeprint", () => {
    for (const link of root.value?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []) {
      link.dataset.printHref = link.getAttribute("href") ?? "";
      link.removeAttribute("href");
    }
  });
  useEventListener("afterprint", () => {
    for (const link of root.value?.querySelectorAll<HTMLAnchorElement>("a[data-print-href]") ?? []) {
      link.setAttribute("href", link.dataset.printHref ?? "");
      delete link.dataset.printHref;
    }
  });
}
