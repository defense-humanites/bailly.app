<script setup lang="ts">
  import type { RouteLocationRaw } from "vue-router";
  import { entryRoute } from "~/utils/entryUri";
  import { transliterateText } from "~/utils/greek";
  import { ACROPHONIC_SIGNS, ALPHABET, greekNumeral, LARGE_NUMBERS, NUMBERS, NUMERAL_LETTERS, NUMERALS_SECTIONS } from "~/utils/greekNumerals";
  import { formatCount } from "~/utils/numbers";

  definePageMeta({
    layout: "single-column",
  });

  useSeoMeta({
    title: "Chiffres et nombres grecs de 1 à 100\u00a0: la numération grecque",
    description: "Les chiffres du grec ancien de 1 à 100 (αʹ, βʹ, γʹ…) et au-delà, les nombres cardinaux et ordinaux, la notation des inscriptions et le rang des 24 lettres de l'alphabet. À lire, à imprimer ou à enregistrer en PDF.",
  });

  /** The text is the reading font's (its bold, the letters of the tables). */
  usePreloadBoldFace();

  // The words in Greek, their transliteration after them, whatever the
  // preference: the page teaches both (the transliteration the site's, which
  // they follow). Never the letters used as figures, which the page is about.

  const HEADING = "scroll-mt-[calc(var(--header-bottom)+1.5rem)] text-lg font-bold";
  /**
   * A section's heading with its first paragraph, never parted on paper
   * (Safari and Firefox ignore a heading's `break-after`).
   */
  const OPENING = "space-y-4 print:break-inside-avoid";
  /**
   * The tables lie on a card's surface, their rows alternately tinted (not on
   * paper). Their layout on paper is always the wide one (`print:`): Safari on
   * iOS judges the breakpoints by the phone's width.
   */
  const SURFACE = "rounded-lg bg-default p-2 ring ring-default sm:p-3 print:p-0 print:ring-0";
  const COLUMN = "pt-1 pb-2 font-medium";
  const ROW = "odd:bg-elevated/60 print:break-inside-avoid print:bg-transparent!";
  const LETTER = "font-serif text-lg/7 text-highlighted";

  /** The nine rows of the letters: a unit, a ten, a hundred. */
  const letterRows = NUMERAL_LETTERS.units.map((_, index) => [1, 10, 100].map(rank => (index + 1) * rank));

  const upTo100 = Array.from({ length: 100 }, (_, index) => index + 1);

  /** Numbers above 999, as examples. */
  const LARGE_EXAMPLES = [1000, 1453, 2026, 10_000, 100_000];

  /**
   * The page's sections, for its table of contents (cf. `PageToc`), which has
   * no room for the first one's title.
   */
  const sections = Object.entries(NUMERALS_SECTIONS).map(([key, { hash, title }]) => ({
    id: hash.slice(1),
    title: key === "letters" ? "Les lettres comme chiffres" : title,
  }));

  const print = (): void => {
    window.print();
  };

  /**
   * No links on paper (a PDF would keep them, as links): their addresses
   * taken off while the page prints, given back after (cf. the `link`
   * utility, for their look).
   */
  const article = useTemplateRef<HTMLElement>("article");
  useEventListener("beforeprint", () => {
    for (const link of article.value?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? []) {
      link.dataset.printHref = link.getAttribute("href") ?? "";
      link.removeAttribute("href");
    }
  });
  useEventListener("afterprint", () => {
    for (const link of article.value?.querySelectorAll<HTMLAnchorElement>("a[data-print-href]") ?? []) {
      link.setAttribute("href", link.dataset.printHref ?? "");
      delete link.dataset.printHref;
    }
  });

  /**
   * The button to print and where the page comes from: under the table of
   * contents where it shows (`xl`), else after the introduction and at the
   * page's end (on paper too, but for the button).
   */
  const [DefinePrintButton, PrintButton] = createReusableTemplate<{ label: string }>();
  const [DefineSource, Source] = createReusableTemplate();

  /** A Greek word in the text, its transliteration after it; its entry, if any. */
  const [DefineTerm, Term] = createReusableTemplate<{ word: string; to?: RouteLocationRaw }>();
</script>

<template>
  <article
    ref="article"
    class="space-y-10 print:[&_p]:text-justify print:[&_p]:hyphens-auto"
  >
    <DefinePrintButton v-slot="{ label }">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-printer"
        :label="label"
        @click="print"
      />
    </DefinePrintButton>
    <DefineTerm v-slot="{ word, to }">
      <NuxtLink
        v-if="to"
        :to="to"
        lang="grc"
        class="link font-serif"
      >{{ word }}</NuxtLink><span
        v-else
        lang="grc"
        class="font-serif"
      >{{ word }}</span>{{ " " }}<span
        lang="grc-Latn"
        class="text-sm text-muted"
      >{{ transliterateText(word) }}</span>
    </DefineTerm>
    <DefineSource>
      <p>
        D'après la «&nbsp;Numération des Grecs&nbsp;», en annexe du dictionnaire grec-français
        d'Anatole&nbsp;Bailly, révisé par Gérard Gréco et son équipe
        (<a
          href="/documents/mesures.pdf"
          target="_blank"
          class="link print:hidden"
        >PDF</a><span class="hidden print:inline">en PDF sur bailly.app</span>, avec les mesures, les monnaies et le calendrier).
      </p>
    </DefineSource>

    <PageHeader
      title="La numération grecque"
      subtitle="Lire et écrire les nombres en grec ancien, de 1 à 100 et au-delà."
    />

    <div class="relative space-y-10">
      <PageToc :sections="sections">
        <div class="mt-6 space-y-4 border-t border-default px-2.5 pt-6 text-xs/5 text-muted">
          <PrintButton label="Imprimer la page" />
          <Source />
        </div>
      </PageToc>

      <div class="space-y-6">
        <div class="-mt-4 xl:hidden print:hidden">
          <PrintButton label="Imprimer ou enregistrer en PDF" />
        </div>
        <p>
          Les Grecs n'avaient pas de chiffres à part&nbsp;: ils comptaient avec les lettres de leur
          alphabet, suivies d'un signe semblable à un accent aigu, nommé <Term
            word="κεραία"
            :to="entryRoute('keraia')"
          />. Ainsi, <span
            lang="grc"
            class="font-serif"
          >αʹ</span> vaut 1, <span
            lang="grc"
            class="font-serif"
          >ιʹ</span> vaut 10 et <span
            lang="grc"
            class="font-serif"
          >καʹ</span> vaut 21.
        </p>
      </div>

      <section
        aria-labelledby="lettres"
        class="space-y-4"
      >
        <div :class="OPENING">
          <h2
            id="lettres"
            :class="HEADING"
          >
            {{ NUMERALS_SECTIONS.letters.title }}
          </h2>
          <p>
            Neuf lettres servent aux unités, neuf aux dizaines et neuf aux centaines. L'alphabet n'en
            ayant que vingt-quatre, on y intercale, sans en changer l'ordre, trois signes particuliers&nbsp;:
            <span
              lang="grc"
              class="font-serif"
            >ϛ</span> (<Term
              word="ἐπίσημον"
              :to="entryRoute('episêmos')"
            />, l'ancien <Term
              word="δίγαμμα"
              :to="entryRoute('digamma')"
            />, aujourd'hui appelé <Term word="στίγμα" />, littéralement «&nbsp;piqûre&nbsp;») pour 6, <span
              lang="grc"
              class="font-serif"
            >ϟ</span> (<Term
              word="κόππα"
              :to="entryRoute('koppa')"
            />) pour 90 et <span
              lang="grc"
              class="font-serif"
            >ϡ</span> (<Term
              word="σάμπι"
              :to="entryRoute('sampi')"
            />) pour 900.
          </p>
        </div>
        <div :class="SURFACE">
          <table class="w-full table-fixed text-center text-sm tabular-nums">
            <caption class="sr-only">
              Les vingt-sept lettres et signes employés comme chiffres
            </caption>
            <thead>
              <tr class="text-muted">
                <th
                  v-for="rank in ['Unités', 'Dizaines', 'Centaines']"
                  :key="rank"
                  scope="colgroup"
                  colspan="2"
                  :class="COLUMN"
                >
                  {{ rank }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in letterRows"
                :key="row[0]"
                :class="ROW"
              >
                <template
                  v-for="number in row"
                  :key="number"
                >
                  <td class="py-1 text-end text-muted first:rounded-s-md">
                    {{ number }}
                  </td>
                  <td
                    lang="grc"
                    class="py-1 ps-3 text-start last:rounded-e-md"
                    :class="LETTER"
                  >
                    {{ greekNumeral(number) }}
                  </td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-labelledby="de-1-a-100"
        class="space-y-4 print:break-inside-avoid"
      >
        <div :class="OPENING">
          <h2
            id="de-1-a-100"
            :class="HEADING"
          >
            {{ NUMERALS_SECTIONS.upTo100.title }}
          </h2>
          <p>
            Un nombre s'écrit de la plus grande valeur à la plus petite, avec un seul accent à la
            fin&nbsp;: 45 se décompose en 40 (<span
              lang="grc"
              class="font-serif"
            >μ</span>) et 5 (<span
              lang="grc"
              class="font-serif"
            >ε</span>), d'où <span
              lang="grc"
              class="font-serif"
            >μεʹ</span>. Il n'y a pas de zéro.
          </p>
        </div>
        <ol
          class="grid grid-cols-5 gap-y-1 text-center tabular-nums sm:grid-cols-10 print:grid-cols-10"
          :class="SURFACE"
        >
          <li
            v-for="number in upTo100"
            :key="number"
            class="py-1"
          >
            <span class="block text-xs text-muted">{{ number }}</span>
            <span
              lang="grc"
              class="block"
              :class="LETTER"
            >{{ greekNumeral(number) }}</span>
          </li>
        </ol>
      </section>

      <section
        aria-labelledby="compter"
        class="space-y-4"
      >
        <div :class="OPENING">
          <h2
            id="compter"
            :class="HEADING"
          >
            {{ NUMERALS_SECTIONS.words.title }}
          </h2>
          <p>
            Les cardinaux disent combien (un, deux, trois), les ordinaux à quel rang (premier,
            deuxième, troisième).<span class="print:hidden"> Chaque mot mène à son entrée dans le
              Bailly.</span>
          </p>
        </div>
        <div :class="SURFACE">
          <table class="w-full table-fixed text-start text-sm">
            <caption class="sr-only">
              Les nombres cardinaux et ordinaux de 1 à 20, puis les dizaines jusqu'à 100
            </caption>
            <thead>
              <tr class="text-start text-muted">
                <th
                  scope="col"
                  class="w-10 pe-3 text-end sm:w-12 print:w-12"
                  :class="COLUMN"
                >
                  <span class="sr-only">Nombre</span>
                </th>
                <th
                  scope="col"
                  class="text-start"
                  :class="COLUMN"
                >
                  Cardinal
                </th>
                <th
                  scope="col"
                  class="text-start"
                  :class="COLUMN"
                >
                  Ordinal
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="{ value, cardinal, ordinal } in NUMBERS"
                :key="value"
                :class="ROW"
              >
                <th
                  scope="row"
                  class="rounded-s-md py-1 pe-3 text-end align-baseline font-normal text-muted tabular-nums"
                >
                  {{ value }}
                </th>
                <td
                  v-for="{ word, uri } in [cardinal, ordinal]"
                  :key="uri"
                  class="py-1 pe-1 align-baseline wrap-anywhere last:rounded-e-md"
                >
                  <!-- On paper, on one line: fewer pages, and no row split
                       across two (Safari does, whatever its `break-inside`). -->
                  <NuxtLink
                    :to="entryRoute(uri)"
                    lang="grc"
                    class="link link-quiet font-serif text-sm/6 text-highlighted sm:text-base/6 print:text-base/6"
                  >{{ word }}</NuxtLink>
                  <span
                    lang="grc-Latn"
                    class="block text-xs text-muted print:ms-3 print:inline"
                  >{{ transliterateText(word) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Les nombres intermédiaires réunissent les deux mots&nbsp;: 21 se dit <Term word="εἷς καὶ εἴκοσι" />
          ou <Term word="εἴκοσι καὶ εἷς" />. Les quatre premiers cardinaux se
          déclinent&#8239;; de 5 à 100, ils sont invariables&#8239;; à partir de 200, les centaines, les
          milliers et les dizaines de milliers se déclinent comme des adjectifs au pluriel
          (<Term word="‑οι" />, <Term word="‑αι" />, <Term word="‑α" />).
        </p>
        <ul
          class="grid gap-x-6 text-sm sm:grid-cols-2 print:grid-cols-2"
          :class="SURFACE"
        >
          <li
            v-for="{ value, cardinal } in LARGE_NUMBERS"
            :key="value"
            class="flex items-baseline gap-3 py-1 print:break-inside-avoid"
          >
            <span class="w-14 shrink-0 text-end text-muted tabular-nums">{{ formatCount(value) }}</span>
            <NuxtLink
              :to="entryRoute(cardinal.uri)"
              lang="grc"
              class="link link-quiet font-serif text-base/6 text-highlighted"
            >{{ cardinal.word }}</NuxtLink>
            <span
              lang="grc-Latn"
              class="text-xs text-muted"
            >{{ transliterateText(cardinal.word) }}</span>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="au-dela-de-999"
        class="space-y-4"
      >
        <div :class="OPENING">
          <h2
            id="au-dela-de-999"
            :class="HEADING"
          >
            {{ NUMERALS_SECTIONS.above999.title }}
          </h2>
          <p>
            Pour les milliers, on reprend les mêmes lettres, marquées en bas à gauche d'un signe
            qui rappelle l'iota souscrit&nbsp;: <span
              lang="grc"
              class="font-serif"
            >αʹ</span> vaut 1, <span
              lang="grc"
              class="font-serif"
            >͵α</span> vaut 1&#8239;000.
          </p>
        </div>
        <dl
          class="flex flex-wrap justify-around gap-x-2 text-center tabular-nums"
          :class="SURFACE"
        >
          <div
            v-for="number in LARGE_EXAMPLES"
            :key="number"
            class="min-w-20 px-2 py-1"
          >
            <dt class="text-xs text-muted">
              {{ formatCount(number) }}
            </dt>
            <dd
              lang="grc"
              :class="LETTER"
            >
              {{ greekNumeral(number) }}
            </dd>
          </div>
        </dl>
        <p>
          On s'arrêtait d'ordinaire à 100&#8239;000. Au-delà, on préférait compter en myriades,
          c'est-à-dire en dizaines de milliers, avec <Term word="μύριοι" /> («&nbsp;dix mille&nbsp;») et un
          adverbe multiplicatif&nbsp;: un million se dit <Term word="ἑκατοντάκις μύριοι" />, «&nbsp;cent fois
          dix mille&nbsp;».
        </p>
      </section>

      <section
        aria-labelledby="inscriptions"
        class="space-y-4"
      >
        <div :class="OPENING">
          <h2
            id="inscriptions"
            :class="HEADING"
          >
            {{ NUMERALS_SECTIONS.inscriptions.title }}
          </h2>
          <p>
            Les anciennes inscriptions emploient un autre système, proche des chiffres romains. Le 1
            s'y écrit d'un simple trait, tandis que les autres signes de base y sont l'initiale du nom
            du nombre (l'ancienne écriture notait <Term word="ἑκατόν" /> avec un <span
              lang="grc"
              class="font-serif"
            >Η</span>). 50, 500, 5&#8239;000 et 50&#8239;000 inscrivent le signe de 10, 100, 1&#8239;000 ou
            10&#8239;000 dans un <span
              lang="grc"
              class="font-serif"
            >Π</span> («&nbsp;cinq fois dix&nbsp;», etc.).
          </p>
        </div>
        <ul
          class="grid grid-cols-2 gap-1 text-center text-sm tabular-nums sm:grid-cols-5 print:grid-cols-5"
          :class="SURFACE"
        >
          <li
            v-for="{ sign, value, from, word } in ACROPHONIC_SIGNS"
            :key="value"
            class="px-1 py-2 print:break-inside-avoid"
          >
            <span
              lang="grc"
              class="block font-serif text-2xl/8 text-highlighted"
            >{{ sign }}</span>
            <span class="block">{{ formatCount(value) }}</span>
            <span class="block text-xs text-muted"><template v-if="word"><span
              lang="grc"
              class="font-serif text-sm"
            >{{ word }}</span> <span lang="grc-Latn">{{ transliterateText(word) }}</span></template><template v-else>{{ from }}</template></span>
          </li>
        </ul>
        <p>
          Les signes s'additionnent. <span
            lang="grc"
            class="font-serif"
          >Ι, Δ, Η, Χ</span> et <span
            lang="grc"
            class="font-serif"
          >Μ</span> peuvent se répéter jusqu'à quatre fois, sans soustraction à la romaine&nbsp;: 4
          s'écrit <span
            lang="grc"
            class="font-serif"
          >ΙΙΙΙ</span>, et <span
            lang="grc"
            class="font-serif"
          >ΔΔΠΙΙ</span> vaut 27.
        </p>
      </section>

      <section
        aria-labelledby="alphabet"
        class="space-y-4"
      >
        <div :class="OPENING">
          <h2
            id="alphabet"
            :class="HEADING"
          >
            {{ NUMERALS_SECTIONS.alphabet.title }}
          </h2>
          <p>
            Les chants de l'<em>Iliade</em> et de l'<em>Odyssée</em> sont désignés par les lettres
            prises dans leur ordre, sans les trois signes intercalés&nbsp;: c'est leur rang, et non leur
            valeur numérique, qui compte. Rang et valeur ne coïncident que pour les cinq premières
            lettres&#8239;; ainsi, le chant <span
              lang="grc"
              class="font-serif"
            >Ω</span> est le vingt-quatrième, alors que <span
              lang="grc"
              class="font-serif"
            >ωʹ</span> vaut 800.
          </p>
        </div>
        <div :class="SURFACE">
          <table class="w-full text-center text-sm tabular-nums">
            <caption class="sr-only">
              Les lettres de l'alphabet grec, leur rang et leur valeur comme chiffres
            </caption>
            <thead>
              <tr class="text-muted">
                <th
                  v-for="column in ['Rang', 'Lettre', 'Nom', 'Valeur']"
                  :key="column"
                  scope="col"
                  :class="COLUMN"
                >
                  {{ column }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="({ letter, name, uri, value }, index) in ALPHABET"
                :key="name"
                :class="ROW"
              >
                <td class="rounded-s-md py-1 text-muted">
                  {{ index + 1 }}<sup>{{ index ? "e" : "re" }}</sup>
                </td>
                <td
                  lang="grc"
                  class="py-1"
                  :class="LETTER"
                >
                  {{ letter }}
                </td>
                <td class="py-1">
                  <NuxtLink
                    :to="entryRoute(uri)"
                    class="link link-quiet"
                  >{{ name }}</NuxtLink>
                </td>
                <td class="rounded-e-md py-1">
                  {{ value }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <footer class="border-t border-default pt-6 text-sm text-muted xl:hidden print:block">
        <Source />
      </footer>
    </div>
  </article>
</template>
