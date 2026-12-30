import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import {
  anchorLinksOf,
  anchorProblems,
  checkDocsAnchors,
  docsAnchorProblems,
  docsPageOf,
  headingIdsOf,
  isAnchorSource,
} from "~/src/lib/checks/check-docs-anchors"
import { readJson } from "~/src/lib/programs/read-json"
import { createTrackedDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

import { APP_URL } from "~/src/presentation/branding"

const SCRIPT = "src/lib/checks/check-docs-anchors.ts"
const ROUTES_PAGE = "content/docs/conventions/routes.en-US.mdx"
const GERMAN_ROUTES_PAGE = "content/docs/conventions/routes.de-DE.mdx"
const DOCS_INDEX = "content/docs/index.en-US.mdx"
const CONVENTIONS_INDEX = "content/docs/conventions/index.en-US.mdx"
const POST = "content/blog/probe.en-US.mdx"
const ENTRY = "content/changelog/1.en-US.mdx"
const FENCE = "```"

const PAGES: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  [ROUTES_PAGE, GERMAN_ROUTES_PAGE, DOCS_INDEX, CONVENTIONS_INDEX, POST].map((page) => [page, new Set()]),
)

const HEADINGS: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  [ROUTES_PAGE, new Set(["streamed-sections", "skeletons"])],
  [GERMAN_ROUTES_PAGE, new Set(["streamed-sections"])],
  [POST, new Set(["sources"])],
])

const { scripts } = readJson({ path: "package.json", schema: checksZodSchemas.packageManifest })

const linksOf = ({ file, source }: { readonly file: string; readonly source: string }): string[] =>
  anchorLinksOf({ file, pages: PAGES, source }).map(({ anchor, line, page }) => `${line} ${page}#${anchor}`)

describe(docsPageOf, () => {
  it("finds a docs page, a section's index page and the docs home in the link's locale", () => {
    expect(docsPageOf({ href: "/docs/conventions/routes#skeletons", locale: I18N.SUPPORTED_LOCALE.DE_DE, pages: PAGES })).toBe(
      GERMAN_ROUTES_PAGE,
    )
    expect(docsPageOf({ href: "/docs/conventions#rules", locale: I18N.SUPPORTED_LOCALE.EN_US, pages: PAGES })).toBe(CONVENTIONS_INDEX)
    expect(docsPageOf({ href: `${APP_URL}/docs#start`, locale: I18N.SUPPORTED_LOCALE.EN_US, pages: PAGES })).toBe(DOCS_INDEX)
  })

  it("finds no page for a path the docs do not have", () => {
    expect(docsPageOf({ href: "/docs/conventions/gone#x", locale: I18N.SUPPORTED_LOCALE.EN_US, pages: PAGES })).toBe("")
  })
})

describe(anchorLinksOf, () => {
  it("reads links to docs pages with an anchor, in Markdown links, href attributes and site URLs, with the line of each", () => {
    const source = [
      "See [routes](/docs/conventions/routes#streamed-sections) and [the docs](/docs/conventions/routes).",
      `<a href="/docs/conventions/routes#skeletons">x</a> [home](${APP_URL}/docs#start)`,
    ].join("\n")

    expect(linksOf({ file: ROUTES_PAGE, source })).toStrictEqual([
      `1 ${ROUTES_PAGE}#streamed-sections`,
      `2 ${ROUTES_PAGE}#skeletons`,
      `2 ${DOCS_INDEX}#start`,
    ])
  })

  it("reads the link's locale from the page, and decodes the anchor", () => {
    expect(linksOf({ file: "content/blog/probe.de-DE.mdx", source: "[a](/docs/conventions/routes#streamed%2Dsections)" })).toStrictEqual([
      `1 ${GERMAN_ROUTES_PAGE}#streamed-sections`,
    ])
  })

  it("reads links to a heading of the same docs page or blog post, and not in a changelog entry", () => {
    expect(linksOf({ file: POST, source: "[a](#sources)" })).toStrictEqual([`1 ${POST}#sources`])
    expect(linksOf({ file: ENTRY, source: "[a](#sources)" })).toStrictEqual([])
  })

  it("reads links from a Markdown file to the source of a docs page, from the file's folder", () => {
    const source =
      "[a](content/docs/conventions/routes.en-US.mdx#skeletons) [b](../content/docs/conventions/routes.de-DE.mdx#streamed-sections) [c](README.md#x)"

    expect(linksOf({ file: "README.md", source })).toStrictEqual([
      `1 ${ROUTES_PAGE}#skeletons`,
      "1 ../content/docs/conventions/routes.de-DE.mdx#streamed-sections",
    ])
    expect(linksOf({ file: "remotion/README.md", source })).toStrictEqual([
      `1 remotion/${ROUTES_PAGE}#skeletons`,
      `1 ${GERMAN_ROUTES_PAGE}#streamed-sections`,
    ])
    expect(linksOf({ file: POST, source: "[a](content/docs/conventions/routes.en-US.mdx#skeletons)" })).toStrictEqual([])
  })

  it("reads a link to the site from a Markdown file in the default locale", () => {
    expect(linksOf({ file: ".github/CONTRIBUTING.md", source: `[a](${APP_URL}/docs/conventions/routes#skeletons)` })).toStrictEqual([
      `1 ${ROUTES_PAGE}#skeletons`,
    ])
  })

  it("reads links in messages, in the messages' locale", () => {
    expect(
      linksOf({
        file: "messages/de-DE/pages.probe.json",
        source: '{\n  "body": "<a href=\\"/docs/conventions/routes#streamed-sections\\">x</a>"\n}',
      }),
    ).toStrictEqual([`2 ${GERMAN_ROUTES_PAGE}#streamed-sections`])
  })

  it("leaves out links in code", () => {
    expect(
      linksOf({
        file: ROUTES_PAGE,
        source: `\`[a](/docs/conventions/routes#gone)\`\n\n${FENCE}md\n[a](/docs/conventions/routes#gone)\n${FENCE}`,
      }),
    ).toStrictEqual([])
  })
})

describe(headingIdsOf, () => {
  it("names each heading by its explicit id, or else by the slug of its text, and counts repeated headings", () => {
    const source = [
      "---",
      "title: Probe",
      "# not a heading",
      "---",
      "",
      "## Streamed sections",
      "### `useQuery` in [loaders](/docs)",
      "## Gestreamte Abschnitte [#skeletons]",
      "## Skeletons",
      "## Streamed sections",
      `${FENCE}md`,
      "## In code",
      FENCE,
    ].join("\n")

    expect(headingIdsOf({ source, steps: false })).toStrictEqual(
      new Set(["streamed-sections", "usequery-in-loaders", "skeletons", "skeletons-1", "streamed-sections-1"]),
    )
  })

  it("drops the step number and the step tag of a docs page's headings, as Fumadocs numbers them as steps", () => {
    const source = "## 1. Add the path\n## Create the file [step]\n## 2. Write it [#write]"

    expect(headingIdsOf({ source, steps: true })).toStrictEqual(new Set(["add-the-path", "create-the-file", "write"]))
    expect(headingIdsOf({ source, steps: false })).toStrictEqual(new Set(["1-add-the-path", "create-the-file-step", "write"]))
  })
})

describe(anchorProblems, () => {
  it("names a link to a heading that the page in its locale does not have", () => {
    expect(
      anchorProblems({
        file: "content/docs/features/probe.de-DE.mdx",
        headings: HEADINGS,
        source: "[a](/docs/conventions/routes#skeletons)",
      }),
    ).toStrictEqual([
      `content/docs/features/probe.de-DE.mdx:1 links to /docs/conventions/routes#skeletons, but ${GERMAN_ROUTES_PAGE} has no heading or [#id] named skeletons`,
    ])
  })

  it("names a link to a docs page that does not exist in the link's locale", () => {
    expect(anchorProblems({ file: ENTRY, headings: HEADINGS, source: "[a](/docs/features/gone#x)" })).toStrictEqual([
      `${ENTRY}:1 links to /docs/features/gone#x, which has no docs page in en-US`,
    ])
  })

  it("accepts a link to a heading the page has", () => {
    expect(
      anchorProblems({ file: POST, headings: HEADINGS, source: "[a](#sources) [b](/docs/conventions/routes#skeletons)" }),
    ).toStrictEqual([])
  })
})

describe(docsAnchorProblems, () => {
  it("prints the problems and fails, as the check of a repository", () => {
    const output = captureProgramOutput()

    checkDocsAnchors(createTrackedDirectory({ [ENTRY]: "- [a](/docs/conventions/routes#gone)\n", [ROUTES_PAGE]: "## 1. Skeletons\n" }))

    expect(output.stderr()).toBe(
      `${ENTRY}:1 links to /docs/conventions/routes#gone, but ${ROUTES_PAGE} has no heading or [#id] named gone\n`,
    )
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("prints that it passed, as the check of a repository", () => {
    const output = captureProgramOutput()

    checkDocsAnchors(createTrackedDirectory({ [ENTRY]: "- [a](/docs/conventions/routes#skeletons)\n", [ROUTES_PAGE]: "## 1. Skeletons\n" }))

    expect(output.stdout()).toBe(`${CHECKS.PASSED.DOCS_ANCHORS}\n`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("reads the tracked docs, blog, changelog, Markdown and messages of a repository", () => {
    const root = createTrackedDirectory(
      Object.fromEntries([
        [ENTRY, "- [a](/docs/conventions/routes#gone)\n"],
        [ROUTES_PAGE, "## 1. Skeletons\n"],
        ["README.md", "[a](content/docs/conventions/routes.en-US.mdx#skeletons)\n"],
        ["messages/en-US/pages.probe.json", '{ "a": "[a](/docs/conventions/routes#skeletons)" }\n'],
        ["src/probe.ts", "export const a = '[a](/docs/conventions/routes#gone)'\n"],
      ]),
    )

    expect(docsAnchorProblems(root)).toStrictEqual([
      `${ENTRY}:1 links to /docs/conventions/routes#gone, but ${ROUTES_PAGE} has no heading or [#id] named gone`,
    ])
  })

  it("reads docs pages, blog posts, changelog entries, Markdown files and messages", () => {
    expect(
      [ROUTES_PAGE, POST, ENTRY, "README.md", "messages/en-US/common.json", "src/probe.ts", "content/docs/meta.en-US.json"].filter((file) =>
        isAnchorSource(file),
      ),
    ).toStrictEqual([ROUTES_PAGE, POST, ENTRY, "README.md", "messages/en-US/common.json"])
  })

  it("runs in the check, right after the reference check", () => {
    expect(scripts["check:docs-anchors"]).toBe(`bun ${SCRIPT}`)
    expect(scripts["check"]).toContain("bun run check:docs-references && bun run check:docs-anchors && ")
  })
})
