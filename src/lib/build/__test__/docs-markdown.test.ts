import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { docsMarkdownPath } from "~/src/integrations/fumadocs/fumadocs.markdown-path"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { priceInHours } from "~/src/modules/license/license.pricing"

import { docsMarkdown, llmsFullText, llmsText, writeDocsMarkdown } from "~/src/lib/build/docs-markdown"

import { ROUTES } from "~/src/routes"

const ORIGIN = "https://saasyland.com"
const PATHNAME = "/docs/guides/add-a-feature"

const page = ({ body, title = "<h1>Add a feature</h1><p>Build one end to end.</p>" }: { readonly body: string; readonly title?: string }) =>
  `<!doctype html><html><body><nav>Site</nav><article data-layout-content="" id="nd-page"><div><a href="/docs/guides">Guides</a></div>${title}<details><summary>On this page</summary><a href="#model">Model</a></details><div class="prose flex-1">${body}</div><div class="@container"><a href="/docs/guides/next">Next</a></div></article></body></html>`

const docsPage = ({ description, title }: { readonly description: string; readonly title: string }) =>
  page({ body: `<p>${title} body.</p>`, title: `<h1>${title}</h1><p>${description}</p>` })

const markdownOf = ({
  body,
  locale = I18N.SUPPORTED_LOCALE.EN_US,
}: {
  readonly body: string
  readonly locale?: typeof I18N.SUPPORTED_LOCALE.EN_US | typeof I18N.SUPPORTED_LOCALE.PL_PL
}) => docsMarkdown({ html: page({ body }), locale, origin: ORIGIN, pathname: PATHNAME }).markdown

describe(docsMarkdown, () => {
  it("writes the title and description, then the body, and leaves out the breadcrumb, the table of contents and the pager", () => {
    const result = docsMarkdown({
      html: page({ body: "<p>Start here.</p>" }),
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      origin: ORIGIN,
      pathname: PATHNAME,
    })

    expect(result).toStrictEqual({
      description: "Build one end to end.",
      markdown: "# Add a feature\n\nBuild one end to end.\n\nStart here.\n",
      title: "Add a feature",
      url: `${ORIGIN}${PATHNAME}`,
    })
  })

  it("addresses a page of another locale at its localized URL", () => {
    const result = docsMarkdown({
      html: page({ body: "<p>Tekst.</p>" }),
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      origin: ORIGIN,
      pathname: PATHNAME,
    })

    expect(result.url).toBe(`${ORIGIN}/pl-PL${PATHNAME}`)
  })

  it("writes headings without their own anchor links and copy links, keeping their code", () => {
    expect(
      markdownOf({
        body: '<h2 id="model"><a href="#model">Model the <code>table</code></a><a data-heading-link="" href="#model"><svg></svg></a><button>Copy</button></h2><h3>Plain</h3>',
      }),
    ).toContain("## Model the `table`\n\n### Plain")
  })

  it("makes every link absolute, against the page for an anchor and against the site for a path", () => {
    expect(
      markdownOf({
        body: '<p><a href="#model">Model</a>, <a href="/docs/cli">CLI</a>, <a href="https://bun.sh/">Bun</a> and <a href="/x"></a></p>',
      }),
    ).toContain(`[Model](${ORIGIN}${PATHNAME}#model), [CLI](${ORIGIN}/docs/cli), [Bun](https://bun.sh/) and`)
  })

  it("keeps emphasis, line breaks, images, task list boxes and code with backticks", () => {
    expect(
      markdownOf({
        body: '<p><strong>Bold</strong> <b>also</b> <em>slanted</em> <i>too</i><br>next <img alt="Logo" src="/icon.svg"><img src="/blank.svg"><img alt="No source"> <code>a `b` c</code> <code>plain<!-- note --></code></p><ul><li><input type="checkbox" checked>Done</li><li><input type="checkbox">Open</li></ul>',
      }),
    ).toContain(
      `**Bold** **also** *slanted* *too*\nnext ![Logo](${ORIGIN}/icon.svg)![](${ORIGIN}/blank.svg) \`\` a \`b\` c \`\` \`plain\`\n\n- [x] Done\n- [ ] Open`,
    )
  })

  it("writes nested and numbered lists with their paragraphs indented under the item", () => {
    expect(markdownOf({ body: "<ol><li><p>One</p><ul><li>Nested</li></ul></li><li>Two</li></ol>" })).toContain("1. One\n  - Nested\n2. Two")
  })

  it("fences a highlighted code block line by line and a plain one as written, longer than any backticks inside", () => {
    expect(
      markdownOf({
        body: '<figure class="shiki"><button>Copy code</button><div><pre><code><span class="line"><span>bun</span><span> install</span></span><span class="line"><span>echo ```</span></span></code></pre></div></figure><pre>plain\n</pre>',
      }),
    ).toContain("````\nbun install\necho ```\n````\n\n```\nplain\n```")
  })

  it("writes a table with its caption, its header row and every cell, escaping pipes", () => {
    expect(
      markdownOf({
        body: "<table><caption>Admin</caption><thead><tr><th>Path</th><th>Guard</th></tr></thead><tbody><tr><td><code>/admin</code></td><td><p>a | b</p></td></tr></tbody></table>",
      }),
    ).toContain("**Admin**\n\n| Path | Guard |\n| --- | --- |\n| `/admin` | a \\| b |")
  })

  it("quotes a blockquote, rules a line and titles a disclosure by its summary", () => {
    expect(
      markdownOf({ body: "<blockquote><p>Note</p><p>More</p></blockquote><hr><details><summary>Why</summary><p>Because.</p></details>" }),
    ).toContain("> Note\n>\n> More\n\n---\n\n**Why**\n\nBecause.")
  })

  it("leaves out what is hidden from readers and controls, and writes each card as a link of its own with its blocks flattened into it", () => {
    expect(
      markdownOf({
        body: '<p>Kept<span aria-hidden="true">hidden</span><script>x()</script><style>p{}</style></p><div><a href="/docs/cli"><div><svg></svg><p>CLI</p></div><p>Run it</p></a><a href="/docs/guides"><p>Guides</p></a></div>',
      }),
    ).toContain(`Kept\n\n[CLI Run it](${ORIGIN}/docs/cli)\n\n[Guides](${ORIGIN}/docs/guides)`)
  })

  it("writes a tier's price and hours from the declared prices into their slots, in the page's language", () => {
    const body = `<p>Core costs <span ${LICENSE.TIER_PRICE_SLOT.PRICE}="${LICENSE.TIER.CORE}"></span>, about <span ${LICENSE.TIER_PRICE_SLOT.HOURS}="${LICENSE.TIER.CORE}"></span> of work.</p>`

    expect(markdownOf({ body })).toContain(
      `Core costs ${new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { currency: DEFAULT_CURRENCY.CODE, style: "currency", trailingZeroDisplay: "stripIfInteger" }).format(PRICING.TIER_PRICES[LICENSE.TIER.CORE])}, about ${new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { style: "unit", unit: "hour", unitDisplay: "long" }).format(priceInHours(PRICING.TIER_PRICES[LICENSE.TIER.CORE]))} of work.`,
    )
    expect(
      markdownOf({ body: `<p><span ${LICENSE.TIER_PRICE_SLOT.PRICE}="unknown">text</span></p>`, locale: I18N.SUPPORTED_LOCALE.PL_PL }),
    ).toContain("text")
  })

  it("runs a step's text and blocks together, as they read", () => {
    expect(
      markdownOf({
        body: '<div class="fd-steps"><div class="fd-step"><a href="/docs/a">A</a>: first.</div><div class="fd-step"><h2>B</h2><p>Second.</p></div></div>',
      }),
    ).toContain(`[A](${ORIGIN}/docs/a): first.\n\n## B\n\nSecond.`)
  })

  it("fails on a page without a docs article", () => {
    expect(() =>
      docsMarkdown({ html: "<p>Not a docs page</p>", locale: I18N.SUPPORTED_LOCALE.EN_US, origin: ORIGIN, pathname: PATHNAME }),
    ).toThrow(`${ORIGIN}${PATHNAME} has no docs article with a title, a description and a body`)
    expect(() =>
      docsMarkdown({
        html: page({ body: "<p>x</p>", title: "<h1>Title</h1><div>No description</div>" }),
        locale: I18N.SUPPORTED_LOCALE.EN_US,
        origin: ORIGIN,
        pathname: PATHNAME,
      }),
    ).toThrow("has no docs article")
  })
})

describe("llms files", () => {
  const pages = [
    { description: "First page.", markdown: "# One\n\nFirst page.\n", title: "One", url: `${ORIGIN}/docs/one` },
    { description: "Second page.", markdown: "# Two\n\nSecond page.\n", title: "Two", url: `${ORIGIN}/docs/two` },
  ]

  it("joins every page into one file, each titled with its URL", () => {
    expect(llmsFullText(pages)).toBe(`# One (${ORIGIN}/docs/one)\n\nFirst page.\n\n# Two (${ORIGIN}/docs/two)\n\nSecond page.\n`)
  })

  it("adds every page's Markdown file under the curated llms.txt", () => {
    expect(llmsText({ curated: "# SaaSy Land\n\n> Summary\n\n", pages })).toBe(
      `# SaaSy Land\n\n> Summary\n\n## Docs as Markdown\n\nEvery docs page below is a Markdown file, and llms-full.txt holds them all in one.\n\n- [One](${ORIGIN}/docs/one.md): First page.\n- [Two](${ORIGIN}/docs/two.md): Second page.\n`,
    )
  })
})

describe(docsMarkdownPath, () => {
  it("names the Markdown file of a docs page after its localized path", () => {
    expect(docsMarkdownPath({ locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: PATHNAME })).toBe(`${PATHNAME}.md`)
    expect(docsMarkdownPath({ locale: I18N.SUPPORTED_LOCALE.UK_UA, pathname: ROUTES.DOCS.INDEX })).toBe("/uk-UA/docs.md")
  })
})

describe(writeDocsMarkdown, () => {
  const directories: string[] = []

  afterEach(async () => {
    await Promise.all(directories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })))
  })

  const built = async (files: Record<string, string>): Promise<string> => {
    const directory = await mkdtemp(join(tmpdir(), "docs-markdown-"))
    directories.push(directory)
    await Promise.all(
      Object.entries(files).map(async ([path, text]) => {
        await mkdir(dirname(join(directory, path)), { recursive: true })
        await writeFile(join(directory, path), text)
      }),
    )

    return directory
  }

  it("writes every listed docs page as Markdown beside its page, and the English pages into llms.txt and the llms-full.txt files", async () => {
    const directory = await built({
      "docs/guides/add-a-feature/index.html": docsPage({ description: "Build one.", title: "Add a feature" }),
      "docs/index.html": docsPage({ description: "Everything.", title: "Documentation" }),
      "docs/project/changelog/page/2/index.html": docsPage({ description: "Older changes.", title: "Changelog, page 2" }),
      "llms.txt": "# SaaSy Land\n",
      "pl-PL/docs/guides/add-a-feature/index.html": docsPage({ description: "Zbuduj ją.", title: "Dodawanie funkcji" }),
    })
    const listed = ["/docs/guides/add-a-feature", ROUTES.DOCS.INDEX, "/docs/project/changelog/page/2", ROUTES.BLOG.INDEX].map(
      (pathname) => ({
        canonical: `${ORIGIN}${pathname}`,
        lang: I18N.SUPPORTED_LOCALE.EN_US,
      }),
    )

    await writeDocsMarkdown({
      directory,
      origin: ORIGIN,
      pages: [...listed, { canonical: `${ORIGIN}/pl-PL/docs/guides/add-a-feature`, lang: I18N.SUPPORTED_LOCALE.PL_PL }],
    })
    const read = (path: string) => readFile(join(directory, path), "utf8")

    await expect(read("docs.md")).resolves.toBe("# Documentation\n\nEverything.\n\nDocumentation body.\n")
    await expect(read("pl-PL/docs/guides/add-a-feature.md")).resolves.toBe("# Dodawanie funkcji\n\nZbuduj ją.\n\nDodawanie funkcji body.\n")
    await expect(read("docs/project/changelog/page/2.md")).resolves.toContain("# Changelog, page 2")
    await expect(read("llms.txt")).resolves.toBe(
      `# SaaSy Land\n\n## Docs as Markdown\n\nEvery docs page below is a Markdown file, and llms-full.txt holds them all in one.\n\n- [Documentation](${ORIGIN}/docs.md): Everything.\n- [Add a feature](${ORIGIN}/docs/guides/add-a-feature.md): Build one.\n`,
    )
    await expect(read("llms-full.txt")).resolves.toBe(
      `# Documentation (${ORIGIN}/docs)\n\nEverything.\n\nDocumentation body.\n\n# Add a feature (${ORIGIN}/docs/guides/add-a-feature)\n\nBuild one.\n\nAdd a feature body.\n`,
    )
    await expect(read("docs/guides/llms-full.txt")).resolves.toBe(
      `# Add a feature (${ORIGIN}/docs/guides/add-a-feature)\n\nBuild one.\n\nAdd a feature body.\n`,
    )
  })
})
