<script setup lang="ts">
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

  // Greek may be transliterated (a preference): the number words, never the
  // letters used as figures, which the page is about.
  const greek = useGreek();

  const HEADING = "scroll-mt-[calc(var(--header-bottom)+1.5rem)] text-lg font-bold print:break-after-avoid";
  /** The tables lie on a card's surface, their rows alternately tinted. */
  const SURFACE = "rounded-lg bg-default p-2 ring ring-default sm:p-3 print:p-0 print:ring-0";
  const COLUMN = "pt-1 pb-2 font-medium";
  const ROW = "odd:bg-elevated/60 print:break-inside-avoid";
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
   * The button to print and where the page comes from: under the table of
   * contents where it shows (`xl`), else after the introduction and at the
   * page's end (on paper too, but for the button).
   */
  const [DefinePrintButton, PrintButton] = createReusableTemplate<{ label: string }>();
  const [DefineSource, Source] = createReusableTemplate();
</script>

<template>
  <article class="space-y-10">
    <DefinePrintButton v-slot="{ label }">
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-printer"
        :label="label"
        @click="print"
      />
    </DefinePrintButton>
    <DefineSource>
      <p>
        D'après la «&nbsp;Numération des Grecs&nbsp;», en annexe du dictionnaire grec-français
        d'Anatole Bailly, revu par Gérard Gréco et son équipe
        (<a
          href="/documents/mesures.pdf"
          target="_blank"
          class="link"
        >PDF</a>, avec les mesures, les monnaies et le calendrier).
      </p>
    </DefineSource>

    <PageHeader
      title="La numération grecque"
      subtitle="Lire, écrire et dire les nombres en grec ancien, de 1 à 100 et au-delà."
    />

    <div class="relative space-y-10">
      <PageToc :sections="sections">
        <div class="mt-6 space-y-4 border-t border-default px-2.5 pt-6 text-xs/5 text-muted">
          <PrintButton label="Imprimer la page" />
          <Source />
        </div>
      </PageToc>

      <div class="space-y-3">
        <p>
          Les Grecs n'avaient pas de chiffres à part&nbsp;: ils comptaient avec les lettres de leur
          alphabet, suivies d'un accent. Ainsi, <span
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
        <div class="xl:hidden print:hidden">
          <PrintButton label="Imprimer ou enregistrer en PDF" />
        </div>
      </div>

      <section
        aria-labelledby="lettres"
        class="space-y-4"
      >
        <h2
          id="lettres"
          :class="HEADING"
        >
          {{ NUMERALS_SECTIONS.letters.title }}
        </h2>
        <p>
          Neuf lettres servent aux unités, neuf aux dizaines, neuf aux centaines. L'alphabet n'en
          ayant que vingt-quatre, on y ajoute trois signes&nbsp;: <span
            lang="grc"
            class="font-serif"
          >ϛ</span> (stigma) pour 6, <span
            lang="grc"
            class="font-serif"
          >ϟ</span> (<NuxtLink
            :to="entryRoute('koppa')"
            class="link"
          >koppa</NuxtLink>) pour 90 et <span
            lang="grc"
            class="font-serif"
          >ϡ</span> (<NuxtLink
            :to="entryRoute('sampi')"
            class="link"
          >sampi</NuxtLink>) pour 900.
        </p>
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
        <ol
          class="grid grid-cols-5 gap-y-1 text-center tabular-nums sm:grid-cols-10"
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
        <h2
          id="compter"
          :class="HEADING"
        >
          {{ NUMERALS_SECTIONS.words.title }}
        </h2>
        <p>
          Les cardinaux disent combien (un, deux, trois), les ordinaux à quel rang (premier,
          deuxième, troisième). Chaque mot mène à son entrée dans le Bailly.
        </p>
        <div :class="SURFACE">
          <table class="w-full table-fixed text-start text-sm">
            <caption class="sr-only">
              Les nombres cardinaux et ordinaux de 1 à 100
            </caption>
            <thead>
              <tr class="text-start text-muted">
                <th
                  scope="col"
                  class="w-10 pe-3 text-end sm:w-12"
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
                  <NuxtLink
                    :to="entryRoute(uri)"
                    :lang="greek.lang.value"
                    class="font-serif text-sm/6 text-highlighted hover:text-primary sm:text-base/6"
                  >{{ greek.text(word) }}</NuxtLink>
                  <span
                    v-if="!greek.transliterated.value"
                    class="block text-xs text-muted"
                  >{{ transliterateText(word) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Les nombres intermédiaires réunissent les deux mots&nbsp;: 21 se dit <span
            :lang="greek.lang.value"
            class="font-serif"
          >{{ greek.text("εἷς καὶ εἴκοσι") }}</span> ou <span
            :lang="greek.lang.value"
            class="font-serif"
          >{{ greek.text("εἴκοσι καὶ εἷς") }}</span>. Seuls les quatre premiers cardinaux se
          déclinent, puis de nouveau les centaines à partir de 200, les milliers et les dizaines
          de milliers.
        </p>
        <ul
          class="grid gap-x-6 text-sm sm:grid-cols-2"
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
              :lang="greek.lang.value"
              class="font-serif text-base/6 text-highlighted hover:text-primary"
            >{{ greek.text(cardinal.word) }}</NuxtLink>
            <span
              v-if="!greek.transliterated.value"
              class="text-xs text-muted"
            >{{ transliterateText(cardinal.word) }}</span>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="au-dela-de-999"
        class="space-y-4"
      >
        <h2
          id="au-dela-de-999"
          :class="HEADING"
        >
          {{ NUMERALS_SECTIONS.above999.title }}
        </h2>
        <p>
          Pour les milliers, on reprend les mêmes lettres, précédées d'un signe placé en bas à
          gauche&nbsp;: <span
            lang="grc"
            class="font-serif"
          >αʹ</span> vaut 1, <span
            lang="grc"
            class="font-serif"
          >͵α</span> vaut 1&#8239;000.
        </p>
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
          Au-dessus de 100&#8239;000, les Grecs préféraient compter en myriades, c'est-à-dire en
          dizaines de milliers&nbsp;: un million se dit <span
            :lang="greek.lang.value"
            class="font-serif"
          >{{ greek.text("ἑκατοντάκις μύριοι") }}</span>, «&nbsp;cent fois dix mille&nbsp;».
        </p>
      </section>

      <section
        aria-labelledby="inscriptions"
        class="space-y-4"
      >
        <h2
          id="inscriptions"
          :class="HEADING"
        >
          {{ NUMERALS_SECTIONS.inscriptions.title }}
        </h2>
        <p>
          Les anciennes inscriptions emploient un autre système, proche des chiffres romains.
          Hormis le trait de l'unité, chaque signe est la première lettre du nombre qu'il désigne
          (l'ancienne écriture notait <span
            lang="grc"
            class="font-serif"
          >ἑκατόν</span> avec un <span
            lang="grc"
            class="font-serif"
          >Η</span>)&#8239;; les multiples de cinq combinent deux signes.
        </p>
        <ul
          class="grid grid-cols-2 gap-1 text-center text-sm tabular-nums sm:grid-cols-5"
          :class="SURFACE"
        >
          <li
            v-for="{ sign, value, from } in ACROPHONIC_SIGNS"
            :key="value"
            class="px-1 py-2 print:break-inside-avoid"
          >
            <span
              lang="grc"
              class="block font-serif text-2xl/8 text-highlighted"
            >{{ sign }}</span>
            <span class="block">{{ formatCount(value) }}</span>
            <span class="block text-xs text-muted">{{ from }}</span>
          </li>
        </ul>
        <p>
          Les signes s'additionnent et peuvent se répéter jusqu'à quatre fois&nbsp;: <span
            lang="grc"
            class="font-serif"
          >ΔΔΠΙΙ</span> vaut&nbsp;27.
        </p>
      </section>

      <section
        aria-labelledby="alphabet"
        class="space-y-4"
      >
        <h2
          id="alphabet"
          :class="HEADING"
        >
          {{ NUMERALS_SECTIONS.alphabet.title }}
        </h2>
        <p>
          Le rang d'une lettre dans l'alphabet n'est pas toujours sa valeur comme chiffre, à cause
          des trois signes ajoutés. C'est le rang qui numérote les chants de l'<em>Iliade</em> et
          de l'<em>Odyssée</em>&nbsp;: le chant <span
            lang="grc"
            class="font-serif"
          >Ω</span> est le vingt-quatrième, alors que <span
            lang="grc"
            class="font-serif"
          >ωʹ</span> vaut&nbsp;800.
        </p>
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
                    class="hover:text-primary"
                  >
                    {{ name }}
                  </NuxtLink>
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
