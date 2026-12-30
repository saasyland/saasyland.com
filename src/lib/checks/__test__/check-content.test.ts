import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { routePaths } from "~/src/modules/_core/utils/route-paths"

import {
  checkContent,
  duplicateSnippetProblems,
  mdxProblems,
  metaProblems,
  pageProblems,
  postCodeProblems,
  pullRequestEntryProblems,
  sourcePages,
} from "~/src/lib/checks/check-content"
import { jsonFileText } from "~/src/lib/encoding/json-file"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

const API_LAYER = "content/docs/architecture/api-layer"
const API_LAYER_LABEL = "docs/architecture/api-layer.pl-PL.mdx"
const CLI_API_ROW = 'name="cliApiBasePath"'
const EXAMPLE_LABEL = "docs/example.de-DE.mdx"
const META_LABEL = "docs/example/meta.de-DE.json"
const META_SLUGS_CHANGED = `Changed navigation slugs in ${META_LABEL}`
const JAPANESE_LABEL = "docs/example.ja-JP.mdx"
const MERGED_PULL_REQUEST = "201"
const ENTRY_LABEL = "changelog/202.de-DE.mdx"
const POST_LABEL = "blog/example.de-DE.mdx"
const ENGLISH_ENTRY = "- Fixed: the checkout keeps the buyer's email address when they return from Polar.\n"

const readApiLayer = (locale: string): string => readFileSync(`${API_LAYER}.${locale}.mdx`, "utf8")

const page = (body: string): string =>
  `---\ntitle: "Pagina di prova nei risultati"\ndescription: "Descrizione di prova della pagina, abbastanza lunga da superare il minimo dei risultati di ricerca."\n---\n\n${body}\n`

const post = (dates: Readonly<Record<string, string>>): string =>
  `---\ntitle: "Post"\n${Object.entries(dates)
    .map(([field, value]) => `${field}: ${value}\n`)
    .join("")}---\n\nBody.\n`

const problemsOf = ({ source, target }: { source: string; target: string }): string[] =>
  mdxProblems({ label: EXAMPLE_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: page(source), target: page(target) })

const ENGLISH_CHANGELOG_ENTRIES = '<ChangelogEntries unreleased="Unreleased" />'
const GERMAN_CHANGELOG_ENTRIES = '<ChangelogEntries unreleased="Unveröffentlicht" />'

describe("the content of the repository", () => {
  it("checks every English docs page, blog post, changelog entry and navigation file", () => {
    expect(sourcePages()).toStrictEqual(
      expect.arrayContaining([
        "blog/ai-coding-agents-repository-readiness.en-US.mdx",
        `changelog/${MERGED_PULL_REQUEST}.en-US.mdx`,
        "docs/index.en-US.mdx",
        "docs/meta.en-US.json",
      ]),
    )
  })

  it.each(sourcePages())("finds no drift between %s and its translations", (sourcePage) => {
    expect(pageProblems({ page: sourcePage })).toStrictEqual([])
  })

  it("fails a translation that lost the CLI licence API row, as pl-PL and pt-BR had", () => {
    const target = readApiLayer(I18N.SUPPORTED_LOCALE.PL_PL)
      .split("\n")
      .filter((line) => !line.includes(CLI_API_ROW))
      .join("\n")

    expect(
      mdxProblems({
        label: API_LAYER_LABEL,
        locale: I18N.SUPPORTED_LOCALE.PL_PL,
        source: readApiLayer(I18N.SUPPORTED_LOCALE.EN_US),
        target,
      }),
    ).toStrictEqual([
      `${API_LAYER_LABEL} leaves out \`src/routes/api/cli.v1.*.ts\` from the English page`,
      `${API_LAYER_LABEL} leaves out \`/*\` from the English page`,
      `${API_LAYER_LABEL} leaves out \`licenseApiHandlers\` from the English page`,
      `${API_LAYER_LABEL} leaves out <RepositoryFact name="cliApiBasePath"> from the English page`,
      `${API_LAYER_LABEL} has 4 table rows where the English page has 5`,
    ])
  })

  it("fails inline code that a translation changes or adds", () => {
    expect(
      problemsOf({
        source: "Spread `timestamps()` and await `flushWaitUntil()`.",
        target: "Rufe `...timestamps()` auf und warte mit `await` auf `flushWaitUntil()`.",
      }),
    ).toStrictEqual([
      `${EXAMPLE_LABEL} leaves out \`timestamps()\` from the English page`,
      `${EXAMPLE_LABEL} adds \`...timestamps()\`, which the English page does not have`,
      `${EXAMPLE_LABEL} adds \`await\`, which the English page does not have`,
    ])
  })

  it("compares the props a page keeps and ignores the titles it translates", () => {
    expect(
      problemsOf({
        source: '<Card title="Guides" href="/docs/guides" />\n\nCore costs <TierPrice tier="core" />.',
        target: '<Card title="Anleitungen" href="/docs/guides" />\n\nCore kostet <TierPrice tier="agency" />.',
      }),
    ).toStrictEqual([
      `${EXAMPLE_LABEL} leaves out <TierPrice tier="core"> from the English page`,
      `${EXAMPLE_LABEL} adds <TierPrice tier="agency">, which the English page does not have`,
    ])
  })

  it("compares the pages a translation links to, whatever their translated anchors", () => {
    expect(
      problemsOf({
        source: "See [Loading skeletons](/docs/architecture/delivery-layer#loading-skeletons) and [Routes](#routes).",
        target: "Siehe [Lade-Skeletons](/docs/architecture/delivery-layer#lade-skeletons) und [Routen](#routen).",
      }),
    ).toStrictEqual([])
    expect(problemsOf({ source: "See [Routes](/docs/reference/routes).", target: "Siehe Routen." })).toStrictEqual([
      `${EXAMPLE_LABEL} leaves out /docs/reference/routes from the English page`,
    ])
  })

  it.each([
    ["[pricing](/pl-PL/#pricing)", "/pl-PL/", "/"],
    ["[docs](/docs/#install)", "/docs/", "/docs"],
    ["[blog](/blog/?page=2)", "/blog/", "/blog"],
    ['<Card title="Guides" href="/docs/guides/" />', "/docs/guides/", "/docs/guides"],
    ["[about](/docs/index)", "/docs/index", "/docs"],
    ["[home](/index.html)", "/index.html", "/"],
    ["[docs](/docs.html)", "/docs.html", "/docs"],
    ["[docs](/en-US/docs)", "/en-US/docs", "/docs"],
    ["[docs](/pl/docs)", "/pl/docs", "/docs"],
    ["[docs](/de-DE/docs)", "/de-DE/docs", "/docs"],
  ])("fails %s, which links to %s instead of %s", (link, path, canonical) => {
    expect(mdxProblems({ label: EXAMPLE_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: page(link), target: page(link) })).toContain(
      `${EXAMPLE_LABEL} links to ${path} instead of ${canonical}, which the site serves without a redirect in the reader's locale`,
    )
  })

  it("passes internal links in their canonical form and leaves external links and code alone", () => {
    expect(
      problemsOf({
        source:
          "See [pricing](/#pricing), [home](/), [docs](/docs?tab=cli#install), [feed](/feed.xml), [site](https://example.com/docs/) and `[x](/docs/)`.",
        target:
          "Siehe [Preise](/#pricing), [Start](/), [Doku](/docs?tab=cli#install), [Feed](/feed.xml), [Seite](https://example.com/docs/) und `[x](/docs/)`.",
      }),
    ).toStrictEqual([])
  })
})

describe("a changelog entry", () => {
  it("checks a changelog entry without asking it for a title, and keeps its English out of the translations", () => {
    expect(
      mdxProblems({
        label: ENTRY_LABEL,
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        source: ENGLISH_ENTRY,
        target: "- Behoben: Der Checkout behält die E-Mail-Adresse.\n",
      }),
    ).toStrictEqual([])
    expect(
      mdxProblems({ label: ENTRY_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: ENGLISH_ENTRY, target: ENGLISH_ENTRY }),
    ).toStrictEqual([`Untranslated English paragraph in ${ENTRY_LABEL}`])
  })

  it.each(["changelog/latest.de-DE.mdx", "changelog/0b9a1b986.de-DE.mdx"])("fails %s, which no merge can date", (label) => {
    expect(mdxProblems({ label, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: ENGLISH_ENTRY, target: "- Behoben.\n" })).toStrictEqual([
      `${label} is named after neither a pull request number nor a full commit hash`,
    ])
  })

  it.each(["Behoben: Der Checkout behält die E-Mail-Adresse.\n", "- Behoben: Der Checkout\n  behält die E-Mail-Adresse.\n"])(
    "fails a changelog entry that is not a list of one-line bullets: %j",
    (target) => {
      expect(mdxProblems({ label: ENTRY_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: ENGLISH_ENTRY, target })).toStrictEqual([
        `${ENTRY_LABEL} must be a list of one-line bullets, each starting with "- ", because the changelog ends every bullet with its pull request and release`,
      ])
    },
  )

  it("lets a translation translate the heading of the changes not on main yet", () => {
    expect(problemsOf({ source: ENGLISH_CHANGELOG_ENTRIES, target: GERMAN_CHANGELOG_ENTRIES })).toStrictEqual([])
  })
})

describe("a bare URL", () => {
  it("fails a bare URL that runs into the text after it, as the Japanese preview deploy page's did", () => {
    const sentence = "ホスト（https://preview.saasyland.com）が応答することを確認します。"

    expect(
      mdxProblems({ label: JAPANESE_LABEL, locale: I18N.SUPPORTED_LOCALE.JA_JP, source: page(sentence), target: page(sentence) }),
    ).toStrictEqual([
      `${JAPANESE_LABEL} has a bare URL that runs into the text after it, so the link takes that text too: https://preview.saasyland.com）が応答することを確認します。`,
    ])
  })

  it.each([
    "ホスト（`https://preview.saasyland.com`）が応答します。",
    "ホスト（[プレビュー](https://preview.saasyland.com)）が応答します。",
    "ホスト (https://preview.saasyland.com) が応答します。",
    'ホスト<a href="https://preview.saasyland.com">プレビュー</a>が応答します。',
  ])("passes a URL that ends where the link should: %s", (sentence) => {
    expect(
      mdxProblems({ label: JAPANESE_LABEL, locale: I18N.SUPPORTED_LOCALE.JA_JP, source: page(sentence), target: page(sentence) }),
    ).toStrictEqual([])
  })
})

const navigation = (pages: readonly string[]): string => jsonFileText({ pages })

const ENGLISH_NAVIGATION = navigation(["---Payments---", "payments", "orders", "---Accounts---", "authentication"])

const navigationProblemsOf = (pages: readonly string[]): string[] =>
  metaProblems({ label: META_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: ENGLISH_NAVIGATION, target: navigation(pages) })

describe("check-content navigation", () => {
  it("accepts a navigation file that translates its separators, and fails one that moves a separator or a page", () => {
    expect(navigationProblemsOf(["---Zahlungen---", "payments", "orders", "---Konten---", "authentication"])).toStrictEqual([])
    expect(navigationProblemsOf(["---Zahlungen---", "payments", "---Konten---", "orders", "authentication"])).toStrictEqual([
      META_SLUGS_CHANGED,
    ])
    expect(navigationProblemsOf(["---Zahlungen---", "orders", "payments", "---Konten---", "authentication"])).toStrictEqual([
      META_SLUGS_CHANGED,
    ])
    expect(navigationProblemsOf(["---Zahlungen---", "payments", "orders", "authentication"])).toStrictEqual([META_SLUGS_CHANGED])
  })
})

const mergeGroupRef = (pullRequest: string): string =>
  `refs/heads/gh-readonly-queue/main/pr-${pullRequest}-0b9a1b9865859643bedbbb41c3f26b3ff6a1eede`

describe("check-content versions", () => {
  it.each([EXAMPLE_LABEL, POST_LABEL])("fails %s when it writes an exact version after a product name", (label) => {
    expect(
      mdxProblems({
        label,
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        source: page("Since Motion 15.0.0, the bundle loads."),
        target: page("Seit Motion 15.0.0 lädt das Bundle."),
      }),
    ).toStrictEqual([
      `${label} writes 15.0.0 in “Seit Motion 15.0.0” without its package right before it: an exact version follows the package's name in a code span, with at most one of “auf”, “von” between them`,
    ])
  })

  it("fails a changelog entry that writes an exact version after a product name instead of its package", () => {
    expect(
      mdxProblems({
        label: ENTRY_LABEL,
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        source: "- Changed: Playwright moved to `@playwright/test` 1.66.0, `resend` to 6.44.0.\n",
        target: "- Geändert: Playwright ist auf `@playwright/test` 1.66.0 gewechselt, `resend` auf 6.44.0.\n",
      }),
    ).toStrictEqual([])
    expect(
      mdxProblems({
        label: ENTRY_LABEL,
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        source: ENGLISH_ENTRY,
        target: "- Geändert: Playwright ist auf 1.66.0 gewechselt.\n",
      }),
    ).toStrictEqual([
      `${ENTRY_LABEL} writes 1.66.0 in “- Geändert: Playwright ist auf 1.66.0” without its package right before it: an exact version follows the package's name in a code span, with at most one of “auf”, “von” between them`,
    ])
  })
})

describe("check-content MDX expressions", () => {
  it("fails a brace outside code, which MDX runs as an expression, as the French environment variables page's {N} did", () => {
    const sentence = "Les trois clés `GITHUB_APP_` font exception{N}: seul `test` les exige."

    expect(
      mdxProblems({ label: EXAMPLE_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: page(sentence), target: page(sentence) }),
    ).toContain(`A brace outside code in ${EXAMPLE_LABEL} is an MDX expression, which fails when the page renders`)
  })

  it.each([
    "Links use `<Link to={ROUTES.X}>`.",
    '<RepositoryTable name="commitTypes" columns={["Type", "Emoji"]} />',
    '<Callout items={[{ label: "x" }]}>Text</Callout>',
    String.raw`A literal \{ brace \}.`,
    "```ts\nconst value = { key: 1 }\n```",
  ])("passes braces in code, in component props and escaped ones: %s", (sentence) => {
    expect(
      mdxProblems({ label: EXAMPLE_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: page(sentence), target: page(sentence) }),
    ).not.toContainEqual(expect.stringContaining("A brace outside code"))
  })
})

describe("check-content blog posts", () => {
  it("fails a post whose MDX imports a module or runs an expression, and names the post and the line", () => {
    const target = page('import { env } from "cloudflare:workers"\n\n<Callout title={env.AUTH_SECRET} />')

    expect(postCodeProblems({ label: POST_LABEL, target })).toStrictEqual([
      `${POST_LABEL}, line 2: an import or export statement runs code`,
      `${POST_LABEL}, line 4: <Callout> has an attribute that is code rather than text, a literal or a frontmatter field`,
    ])
  })
})

describe(pullRequestEntryProblems, () => {
  it("passes a pull request that adds its changelog entry, and a run that is not for a pull request", () => {
    expect(pullRequestEntryProblems({ ref: `refs/pull/${MERGED_PULL_REQUEST}/merge` })).toStrictEqual([])
    expect(pullRequestEntryProblems({ ref: "refs/heads/main" })).toStrictEqual([])
  })

  it("fails a pull request without its changelog entry", () => {
    expect(pullRequestEntryProblems({ ref: "refs/pull/99999/merge" })).toStrictEqual([
      "Pull request #99999 has no changelog entry: add content/changelog/99999.<locale>.mdx in every locale",
    ])
  })

  it("checks the entry of the pull request a merge queue entry tests", () => {
    expect(pullRequestEntryProblems({ ref: mergeGroupRef(MERGED_PULL_REQUEST) })).toStrictEqual([])
    expect(pullRequestEntryProblems({ ref: mergeGroupRef("99999") })).toStrictEqual([
      "Pull request #99999 has no changelog entry: add content/changelog/99999.<locale>.mdx in every locale",
    ])
  })
})

describe("check-content forms of address", () => {
  it.each([
    {
      problems: [`${EXAMPLE_LABEL} uses “Sie” where de-DE addresses the reader as “du”`],
      prose: "Führen Sie `echo Sie` aus, bevor du pushst.",
    },
    { problems: [], prose: "Führe `echo Sie` aus, bevor du pushst." },
  ])("checks the form of address in the prose of a translation and never in its code: $prose", ({ problems, prose }) => {
    const code = "\n\n```sh\necho Sie\n```"

    expect(problemsOf({ source: `Run \`echo Sie\` before you push.${code}`, target: `${prose}${code}` })).toStrictEqual(problems)
  })
})

describe("check-content post dates", () => {
  it.each([
    {
      problem: `${POST_LABEL} has date 2026-08-16 where the English page has date 2026-08-15`,
      target: { date: "2026-08-16", updated: "2026-11-17" },
    },
    {
      problem: `${POST_LABEL} has updated 2026-11-18 where the English page has updated 2026-11-17`,
      target: { date: "2026-08-15", updated: "2026-11-18" },
    },
    {
      problem: `${POST_LABEL} has no updated where the English page has updated 2026-11-17`,
      target: { date: "2026-08-15" },
    },
  ])("fails a post whose translation is dated differently: $problem", ({ problem, target }) => {
    const source = post({ date: "2026-08-15", updated: "2026-11-17" })

    expect(mdxProblems({ label: POST_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source, target: post(target) })).toStrictEqual([problem])
    expect(mdxProblems({ label: POST_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source, target: source })).toStrictEqual([])
  })
})

describe("check-content no-break spaces", () => {
  const FRENCH_POST_LABEL = "blog/example.fr-FR.mdx"
  const FRENCH_DOCS_LABEL = "docs/example.fr-FR.mdx"
  const FRENCH_ENTRY_LABEL = "changelog/202.fr-FR.mdx"
  const code = "\n\n```ts\nconst ok = flag ? 1 : 2\n```\n\n| Critère | Valeur |\n| :------ | -----: |\n| a | b |"
  const source = page(`Run \`a ? b : c\` first.${code}`)
  const french = (prose: string): string => page(`${prose}${code}`)

  it.each([
    { problems: [], prose: "Lancez `a ? b : c` d’abord : c’est rapide !" },
    {
      problems: [`${FRENCH_POST_LABEL} puts U+0020 before “:” where fr-FR needs a no-break space, U+00A0`],
      prose: "Lancez `a ? b : c` d’abord : c’est rapide !",
    },
    {
      problems: [`${FRENCH_POST_LABEL} puts U+0020 before “?” where fr-FR needs a no-break space, U+00A0`],
      prose: "Lancez `a ? b : c` d’abord, vraiment\n?",
    },
  ])("checks the no-break spaces in the prose of a French post and never in its code or tables: $prose", ({ problems, prose }) => {
    expect(mdxProblems({ label: FRENCH_POST_LABEL, locale: I18N.SUPPORTED_LOCALE.FR_FR, source, target: french(prose) })).toStrictEqual(
      problems,
    )
  })

  it("checks the French docs pages as it checks the posts, and leaves the changelog entries out", () => {
    const target = french("Lancez `a ? b : c` d’abord : c’est rapide !")

    expect(mdxProblems({ label: FRENCH_DOCS_LABEL, locale: I18N.SUPPORTED_LOCALE.FR_FR, source, target })).toStrictEqual([
      `${FRENCH_DOCS_LABEL} puts U+0020 before “:” where fr-FR needs a no-break space, U+00A0`,
      `${FRENCH_DOCS_LABEL} puts U+0020 before “!” where fr-FR needs a no-break space, U+00A0`,
    ])
    expect(
      mdxProblems({
        label: FRENCH_ENTRY_LABEL,
        locale: I18N.SUPPORTED_LOCALE.FR_FR,
        source: ENGLISH_ENTRY,
        target: "- Corrigé : le paiement garde l’adresse e-mail.\n",
      }),
    ).toStrictEqual([])
  })
})

const NO_BREAK_SPACE = "\u00A0"

describe("check-content percent signs", () => {
  const source = page("Coverage stays at 100%, and `100 %` stays as written.")

  it.each([
    {
      label: "docs/example.de-DE.mdx",
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      problems: [],
      prose: `Die Abdeckung bleibt bei 100${NO_BREAK_SPACE}%, und \`100 %\` bleibt, wie es ist.`,
    },
    {
      label: "blog/example.es-ES.mdx",
      locale: I18N.SUPPORTED_LOCALE.ES_ES,
      problems: ["blog/example.es-ES.mdx puts U+0020 before “%” where es-ES needs a no-break space, U+00A0"],
      prose: "La cobertura se queda en el 100\n%, y `100 %` queda tal cual.",
    },
    {
      label: "docs/example.pl-PL.mdx",
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      problems: [],
      prose: "Pokrycie zostaje na poziomie 100%, a `100 %` zostaje bez zmian.",
    },
    {
      label: "docs/example.pl-PL.mdx",
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      problems: [
        "docs/example.pl-PL.mdx puts U+0020 before “%” where pl-PL writes it right after its number",
        "docs/example.pl-PL.mdx puts U+00A0 before “%” where pl-PL writes it right after its number",
      ],
      prose: `Pokrycie zostaje na poziomie 100 % albo 99${NO_BREAK_SPACE}%, a \`100 %\` zostaje bez zmian.`,
    },
  ] as const)(
    "checks the space before a percent sign in the prose of $label, never in its code: $prose",
    ({ label, locale, problems, prose }) => {
      expect(mdxProblems({ label, locale, source, target: page(prose) })).toStrictEqual(problems)
    },
  )
})

const titled = (fields: string): string =>
  `---\n${fields}description: "Short."\n---\n\nSaaSy Land and Open SaaS in the body stay as written.\n`

describe("check-content product names", () => {
  it("fails a title or a metaTitle that writes a product name with an ordinary space, in English too", () => {
    const target = titled(`title: "SaaSy Land vs Open${NO_BREAK_SPACE}SaaS"\nmetaTitle: "SaaSy${NO_BREAK_SPACE}Land or Open SaaS"\n`)

    expect(mdxProblems({ label: "blog/example.en-US.mdx", locale: I18N.SUPPORTED_LOCALE.EN_US, source: target, target })).toStrictEqual([
      "blog/example.en-US.mdx title puts U+0020 in “SaaSy Land”, where a no-break space, U+00A0, keeps the product name on one line",
      "blog/example.en-US.mdx metaTitle puts U+0020 in “Open SaaS”, where a no-break space, U+00A0, keeps the product name on one line",
    ])
  })

  it("passes titles that join every product name with a no-break space, and leaves the body alone", () => {
    const target = titled(`title: "SaaSy${NO_BREAK_SPACE}Land vs Open${NO_BREAK_SPACE}SaaS"\nmetaTitle: "TanStack${NO_BREAK_SPACE}Start"\n`)

    expect(mdxProblems({ label: "blog/example.en-US.mdx", locale: I18N.SUPPORTED_LOCALE.EN_US, source: target, target })).toStrictEqual([])
  })
})

const docsPage = (fields: string): string => `---\ntitle: "A page title that search results show"\n${fields}---\n\nBody.\n`

const LONG_LEAD = `description: "${"A lead that reads well on the page. ".repeat(6)}"\n`

const docsProblems = (fields: string): string[] =>
  mdxProblems({ label: "docs/example.en-US.mdx", locale: I18N.SUPPORTED_LOCALE.EN_US, source: docsPage(fields), target: docsPage(fields) })

const docsTranslation = ({
  fields,
  label,
  locale,
}: {
  readonly fields: string
  readonly label: string
  readonly locale: typeof I18N.SUPPORTED_LOCALE.DE_DE | typeof I18N.SUPPORTED_LOCALE.EN_US
}) => ({
  label,
  locale,
  source: docsPage(fields),
  target: docsPage(fields),
})

describe("check-content docs search snippets", () => {
  it("fails a docs page without a description, or whose description runs past what Google shows", () => {
    expect(docsProblems("")).toStrictEqual(["docs/example.en-US.mdx has no search description"])
    expect(docsProblems(LONG_LEAD)).toStrictEqual(["docs/example.en-US.mdx has a search description of 216 columns, more than 155"])
  })

  it("passes a long lead when the page gives a metaDescription that fits", () => {
    expect(
      docsProblems(`${LONG_LEAD}metaDescription: "What the page covers, in one line that tells a searcher what they will find."\n`),
    ).toStrictEqual([])
  })

  it("fails a search title or description too short to tell a searcher what the page covers", () => {
    expect(docsProblems('metaTitle: "Short"\ndescription: "Short."\n')).toStrictEqual([
      "docs/example.en-US.mdx has a search title of 18 columns, fewer than 30",
      "docs/example.en-US.mdx has a search description of 6 columns, fewer than 70",
    ])
  })

  it("fails docs pages of one locale that share a search title or description, and a translation that repeats the English one", () => {
    expect(
      duplicateSnippetProblems([
        docsTranslation({ fields: 'description: "Same."\n', label: "docs/a.en-US.mdx", locale: I18N.SUPPORTED_LOCALE.EN_US }),
        docsTranslation({ fields: 'description: "Same."\n', label: "docs/b.en-US.mdx", locale: I18N.SUPPORTED_LOCALE.EN_US }),
        docsTranslation({ fields: 'description: "Same."\n', label: "docs/a.de-DE.mdx", locale: I18N.SUPPORTED_LOCALE.DE_DE }),
        docsTranslation({ fields: 'description: "Same."\n', label: "blog/a.en-US.mdx", locale: I18N.SUPPORTED_LOCALE.EN_US }),
      ]),
    ).toStrictEqual([
      "docs/a.en-US.mdx, docs/b.en-US.mdx share one search title",
      "docs/a.en-US.mdx, docs/b.en-US.mdx share one search description",
      "docs/a.de-DE.mdx repeats the en-US search title",
      "docs/a.de-DE.mdx repeats the en-US search description",
    ])
  })

  it("finds no shared search title or description among the docs pages of any locale", () => {
    const pages = sourcePages()
      .filter((path) => path.startsWith("docs/"))
      .filter((path) => path.endsWith(".en-US.mdx"))
      .flatMap((path) =>
        I18N.SUPPORTED_LOCALES.map((locale) => {
          const label = path.replace(".en-US.mdx", `.${locale}.mdx`)
          const target = readFileSync(`content/${label}`, "utf8")

          return { label, locale, source: target, target }
        }),
      )

    expect(duplicateSnippetProblems(pages)).toStrictEqual([])
  })
})

const DESCRIPTION = 'description: "What the page covers, in one line that tells a searcher what they will find."\n'
const BLOG_LABEL = "blog/example.en-US.mdx"
const ROUTES_LABEL = "docs/reference/routes.en-US.mdx"
const SCRIPTS_LABEL = "docs/reference/package-scripts.en-US.mdx"
const QUOTED_FILE = "src/lib/checks/check-content.ts"

const englishProblems = ({ body, label }: { body: string; label: string }): string[] => {
  const source = docsPage(DESCRIPTION).replace("Body.", body)

  return mdxProblems({ label, locale: I18N.SUPPORTED_LOCALE.EN_US, source, target: source })
}

const titledCode = ({ code, path }: { code: string; path: string }): string => `\`\`\`ts title="${path}"\n${code}\n\`\`\``

describe("check-content pages", () => {
  it("refuses a page without frontmatter", () => {
    expect(() =>
      mdxProblems({ label: EXAMPLE_LABEL, locale: I18N.SUPPORTED_LOCALE.DE_DE, source: page("Text."), target: "Text.\n" }),
    ).toThrow("Missing MDX frontmatter")
  })

  it("fails a page whose title is blank", () => {
    const target = '---\ntitle: " "\n---\n\nBody.\n'

    expect(mdxProblems({ label: BLOG_LABEL, locale: I18N.SUPPORTED_LOCALE.EN_US, source: target, target })).toStrictEqual([
      `Missing title in ${BLOG_LABEL}`,
    ])
  })

  it("fails a translation that changes a code example or keeps a translation marker", () => {
    expect(problemsOf({ source: "```ts\nconst a = 1\n```", target: "```ts\nconst a = 2\n```\n\nText ZXQ1QXZ." })).toStrictEqual([
      `Changed code examples in ${EXAMPLE_LABEL}`,
      `Unresolved translation marker in ${EXAMPLE_LABEL}`,
    ])
  })

  it("fails a titled code block that is not an excerpt of the file it names, or names a file that does not exist", () => {
    expect(englishProblems({ body: titledCode({ code: "const quoted = 1", path: QUOTED_FILE }), label: BLOG_LABEL })).toStrictEqual([
      `A code block in ${BLOG_LABEL} is not an excerpt of ${QUOTED_FILE}`,
    ])
    expect(englishProblems({ body: titledCode({ code: "const quoted = 1", path: "src/missing.ts" }), label: BLOG_LABEL })).toStrictEqual([
      `A code block in ${BLOG_LABEL} is not an excerpt of src/missing.ts`,
    ])
    expect(
      englishProblems({ body: titledCode({ code: "const MIN_ENGLISH_PROSE_WORDS = 7", path: QUOTED_FILE }), label: BLOG_LABEL }),
    ).toStrictEqual([])
  })

  it("fails a docs page that names a local or project host that no mode allows", () => {
    expect(englishProblems({ body: "Open `localhost:9999` or `nowhere.saasyland.com`.", label: "docs/example.en-US.mdx" })).toStrictEqual([
      "docs/example.en-US.mdx names localhost:9999, which appHostsForMode allows in no mode",
      "docs/example.en-US.mdx names nowhere.saasyland.com, which appHostsForMode allows in no mode",
    ])
  })

  it("fails a routes table row whose path is not its constant's, a row without a path and every route it leaves out", () => {
    const problems = englishProblems({
      body: "| Path | Constant |\n| --- | --- |\n| `/wrong` | `HOME` |\n| Licence | `LICENCE` |\n| `/privacy` | `PRIVACY` |",
      label: ROUTES_LABEL,
    })

    expect(problems).toContain(`${ROUTES_LABEL} lists /wrong for ROUTES.HOME, which is ${routePaths().get("HOME")}`)
    expect(problems).toContain(`${ROUTES_LABEL} lists undefined for ROUTES.LICENCE, which is ${routePaths().get("LICENCE")}`)
    expect(problems).toContain(`${ROUTES_LABEL} does not list TERMS`)
    expect(problems.filter((problem) => /(?:PRIVACY)|(?: (?:HOME|LICENCE)$)/u.test(problem))).toStrictEqual([])
  })

  it("fails a scripts table that lists a script package.json does not define and leaves out one it does", () => {
    const problems = englishProblems({ body: "| Script | Runs |\n| --- | --- |\n| `dev` | Dev |\n| `gone` | Gone |", label: SCRIPTS_LABEL })

    expect(problems).toContain(`${SCRIPTS_LABEL} lists gone, which package.json does not define`)
    expect(problems).toContain(`${SCRIPTS_LABEL} does not list check`)
    expect(problems).not.toContain(`${SCRIPTS_LABEL} does not list dev`)
  })

  it("fails a translation that keeps an English description", () => {
    const description = "This page explains how the checkout works for your team."

    expect(
      mdxProblems({
        label: POST_LABEL,
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        source: `---\ntitle: "Post"\ndescription: "${description}"\n---\n\nBody.\n`,
        target: `---\ntitle: "Beitrag"\ndescription: "${description}"\n---\n\nText.\n`,
      }),
    ).toStrictEqual([`Untranslated description in ${POST_LABEL}`])
  })
})

const contentPage = ({ locale, kind }: { kind: string; locale: string }): string =>
  `---\ntitle: "Fixture ${kind} page ${locale}"\ndescription: "Fixture ${kind} description for ${locale}, long enough for the shortest search result snippet."\n---\n\nBody ${locale}.\n`

const contentRepository = ({ missing = "" }: { missing?: string }): string =>
  createContentDirectory(
    Object.fromEntries(
      I18N.SUPPORTED_LOCALES.flatMap((locale): [string, object | string][] => [
        [`content/docs/guides/index.${locale}.mdx`, contentPage({ kind: "docs", locale })],
        [`content/docs/meta.${locale}.json`, { pages: ["guides"] }],
        [`content/blog/post.${locale}.mdx`, contentPage({ kind: "post", locale })],
      ]).filter(([path]) => path !== missing),
    ),
  )

describe(checkContent, () => {
  it("prints that the content of a repository passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()
    vi.stubEnv("GITHUB_REF", undefined)

    checkContent(contentRepository({}))

    expect(output.stdout()).toBe(`${CHECKS.PASSED.CONTENT}\n`)
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints a missing translation and a pull request without its changelog entry, and fails", () => {
    const output = captureProgramOutput()
    vi.stubEnv("GITHUB_REF", "refs/pull/7/merge")

    checkContent(contentRepository({ missing: "content/docs/guides/index.de-DE.mdx" }))

    expect(output.stderr()).toBe(
      "Missing docs/guides/index.de-DE.mdx\nPull request #7 has no changelog entry: add content/changelog/7.<locale>.mdx in every locale\n",
    )
    expect(output.stdout()).toBe("")
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("looks for the changelog entry of a pull request in the repository it is given", () => {
    const root = createContentDirectory({ "content/changelog/7.en-US.mdx": ENGLISH_ENTRY })

    expect(pullRequestEntryProblems({ ref: "refs/pull/7/merge", root })).toStrictEqual([])
    expect(pullRequestEntryProblems({ ref: "refs/pull/8/merge", root })).toStrictEqual([
      "Pull request #8 has no changelog entry: add content/changelog/8.<locale>.mdx in every locale",
    ])
  })
})
