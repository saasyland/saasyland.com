import { staticClient } from "fumadocs-core/search/client/orama-static"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { createContentDirectory, mdx } from "~/src/platform/testing/lib/content-directory"
import { createGitRepository } from "~/src/platform/testing/lib/git-repository"

import {
  BLOG_DIRECTORY,
  DOCS_DIRECTORY,
  collectBreadcrumbs,
  createContentIndexes,
  readingTimeMinutes,
  tableOfContents,
} from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { BLOG_AUTHOR, BLOG_TAG } from "~/src/data/blog"

const SEARCH_INDEX_URL = "/_build/search-index.json"
const coverSrcSet = (image?: string): Promise<string> => Promise.resolve(`copies of ${String(image)}`)
const WORDS_PER_MINUTE = 220

const DOCS = {
  [`${DOCS_DIRECTORY}/meta.en-US.json`]: JSON.stringify({ pages: ["index", "guide"], title: "Documentation" }),
  [`${DOCS_DIRECTORY}/meta.pl-PL.json`]: JSON.stringify({ pages: ["index", "guide"], title: "Dokumentacja" }),
  [`${DOCS_DIRECTORY}/index.en-US.mdx`]: mdx({ body: "Welcome to the documentation.\n", frontmatter: { title: "Docs" } }),
  [`${DOCS_DIRECTORY}/index.pl-PL.mdx`]: mdx({ body: "Witamy w dokumentacji.\n", frontmatter: { title: "Dokumentacja" } }),
  [`${DOCS_DIRECTORY}/unlisted.en-US.mdx`]: mdx({ body: "A page that no meta file lists.\n", frontmatter: { title: "Unlisted" } }),
  [`${DOCS_DIRECTORY}/guide/meta.en-US.json`]: JSON.stringify({ icon: "Rocket", pages: ["install"], title: "Guide" }),
  [`${DOCS_DIRECTORY}/guide/meta.pl-PL.json`]: JSON.stringify({ icon: "Rocket", pages: ["install"], title: "Przewodnik" }),
  [`${DOCS_DIRECTORY}/guide/install.en-US.mdx`]: mdx({
    body: "## Clone the repository\n\nClone the starter and install dependencies.\n",
    frontmatter: { description: "Install the starter", title: "Install" },
  }),
  [`${DOCS_DIRECTORY}/guide/install.pl-PL.mdx`]: mdx({
    body: "## Sklonuj repozytorium\n\nSklonuj starter i zainstaluj zależności.\n",
    frontmatter: { description: "Instalacja startera", title: "Instalacja" },
  }),
}

const BLOG = {
  [`${BLOG_DIRECTORY}/newer.en-US.mdx`]: mdx({
    body: `## Start with \`bun\` and **care**\n\n${"word ".repeat(660)}\n\n### Ship <Badge>it</Badge>\n\nDone.\n`,
    frontmatter: {
      author: BLOG_AUTHOR.PIOTR_BOROWIECKI,
      date: "2026-09-02",
      description: "Newer description",
      excerpt: "Newer excerpt",
      tags: [BLOG_TAG.STACK],
      title: "Newer",
    },
  }),
  [`${BLOG_DIRECTORY}/older.en-US.mdx`]: mdx({
    body: "Three short words\n",
    frontmatter: {
      author: BLOG_AUTHOR.PIOTR_BOROWIECKI,
      date: "2025-01-01",
      description: "Older description",
      faq: [{ answer: "Because.", question: "Why?" }],
      image: "/older.webp",
      imageAlt: "An older cover",
      title: "Older",
      updated: "2026-01-01",
    },
  }),
  [`${BLOG_DIRECTORY}/draft.en-US.mdx`]: mdx({
    body: "Draft text.\n",
    frontmatter: { author: BLOG_AUTHOR.PIOTR_BOROWIECKI, date: "2026-12-01", published: false, title: "Draft" },
  }),
  [`${BLOG_DIRECTORY}/newer.ja-JP.mdx`]: mdx({
    body: `${"認証と請求の仕組みを学びます。".repeat(100)}\n`,
    frontmatter: { author: BLOG_AUTHOR.PIOTR_BOROWIECKI, date: "2026-09-02", title: "日本語" },
  }),
}

const searchWith = ({ exported, query }: { readonly exported: unknown; readonly query: string }) => {
  vi.stubGlobal(
    "fetch",
    vi.fn<() => Promise<Response>>(() => Promise.resolve(Response.json(exported))),
  )

  return staticClient({ from: `${SEARCH_INDEX_URL}?${crypto.randomUUID()}` }).search(query)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("docs index", () => {
  it("serializes each locale's page tree and keys its pages by slug, each with the trail of linked sections that leads to it", async () => {
    const indexes = await createContentIndexes({ root: createContentDirectory(DOCS) })
    const english = await indexes.docs("en-US")
    const polish = await indexes.docs("pl-PL")

    expect(english.tree.$fumadocs_loader).toBe("page-tree")
    expect(JSON.parse(english.tree.data)).toMatchObject({ name: "Documentation" })
    expect(JSON.parse(polish.tree.data)).toMatchObject({ name: "Dokumentacja" })
    expect(JSON.stringify(english.tree)).toContain("<svg")
    expect(english.pages).toStrictEqual({
      "": {
        breadcrumbs: [{ name: "Documentation", pathname: "/docs" }],
        description: "",
        locale: "en-US",
        metaDescription: undefined,
        metaTitle: undefined,
        path: "index.en-US.mdx",
        pathname: "/docs",
        section: undefined,
        title: "Docs",
      },
      "guide/install": {
        breadcrumbs: [
          { name: "Documentation", pathname: "/docs" },
          { name: "Install", pathname: "/docs/guide/install" },
        ],
        description: "Install the starter",
        locale: "en-US",
        metaDescription: undefined,
        metaTitle: undefined,
        path: "guide/install.en-US.mdx",
        pathname: "/docs/guide/install",
        section: "Guide",
        title: "Install",
      },
      unlisted: {
        breadcrumbs: [
          { name: "Documentation", pathname: "/docs" },
          { name: "Unlisted", pathname: "/docs/unlisted" },
        ],
        description: "",
        locale: "en-US",
        metaDescription: undefined,
        metaTitle: undefined,
        path: "unlisted.en-US.mdx",
        pathname: "/docs/unlisted",
        section: undefined,
        title: "Unlisted",
      },
    })
    expect(polish.pages["guide/install"]).toStrictEqual({
      breadcrumbs: [
        { name: "Dokumentacja", pathname: "/docs" },
        { name: "Instalacja", pathname: "/docs/guide/install" },
      ],
      description: "Instalacja startera",
      locale: "pl-PL",
      metaDescription: undefined,
      metaTitle: undefined,
      path: "guide/install.pl-PL.mdx",
      pathname: "/docs/guide/install",
      section: "Przewodnik",
      title: "Instalacja",
    })
  })

  it("dates each locale's pages by the newest commit that changed their own file when the build asks for dates", async () => {
    const WRITTEN = "2026-11-01T10:00:00.000Z"
    const TRANSLATED = "2026-11-20T08:15:00.000Z"
    const POLISH = "pl-PL"
    const repository = createGitRepository()

    for (const locale of I18N.SUPPORTED_LOCALES) {
      repository.writeFile({
        file: `${DOCS_DIRECTORY}/meta.${locale}.json`,
        source: JSON.stringify({ pages: ["index"], title: "Documentation" }),
      })
      repository.writeFile({
        file: `${DOCS_DIRECTORY}/index.${locale}.mdx`,
        source: mdx({ body: "Welcome.\n", frontmatter: { title: "Docs" } }),
      })
    }

    repository.commit({ committedAt: WRITTEN, subject: "docs: write the docs" })
    repository.writeFile({
      file: `${DOCS_DIRECTORY}/index.${POLISH}.mdx`,
      source: mdx({ body: "Witamy.\n", frontmatter: { title: "Dokumentacja" } }),
    })
    repository.commit({ committedAt: TRANSLATED, subject: "docs: translate the docs" })

    const { docs } = await createContentIndexes({ dated: true, root: repository.path })
    const [english, polish] = await Promise.all([docs(I18N.DEFAULT_LOCALE), docs(POLISH)])

    expect(english.pages[""]).toMatchObject({ modified: WRITTEN })
    expect(polish.pages[""]).toMatchObject({ modified: TRANSLATED })
  })

  it("falls back to the default locale's page when a translation is missing", async () => {
    const { docs } = await createContentIndexes({ root: createContentDirectory(DOCS) })

    const { pages } = await docs("pl-PL")

    expect(pages["unlisted"]).toMatchObject({ locale: "pl-PL", path: "unlisted.en-US.mdx", title: "Unlisted" })
  })
})

describe("blog index", () => {
  it("lists a locale's published posts newest first with their frontmatter, leaving the FAQ to the post that renders it", async () => {
    const { blog } = await createContentIndexes({ root: createContentDirectory(BLOG) })
    const posts = await blog({ coverSrcSet, locale: "en-US" })
    const [newer, older] = posts

    expect(posts.map(({ title }) => title)).toStrictEqual(["Newer", "Older"])
    expect(newer).toMatchObject({
      author: BLOG_AUTHOR.PIOTR_BOROWIECKI,
      date: "2026-09-02",
      description: "Newer description",
      image: undefined,
      imageSrcSet: "copies of undefined",
      path: "newer.en-US.mdx",
      summary: "Newer excerpt",
      tags: [BLOG_TAG.STACK],
      updated: undefined,
      url: "/blog/newer",
    })
    expect(older).not.toHaveProperty("faq")
    expect(older).toMatchObject({
      image: "/older.webp",
      imageAlt: "An older cover",
      imageSrcSet: "copies of /older.webp",
      summary: "Older description",
      tags: [],
      updated: "2026-01-01",
    })
  })

  it("gives each post its plain-text table of contents and reading time", async () => {
    const { blog } = await createContentIndexes({ root: createContentDirectory(BLOG) })
    const [newer, older] = await blog({ coverSrcSet, locale: "en-US" })

    expect(newer?.toc).toStrictEqual([
      { depth: 2, title: "Start with bun and care", url: "#start-with-bun-and-care" },
      { depth: 3, title: "Ship it", url: "#ship-it" },
    ])
    expect(newer?.readingTimeMinutes).toBe(3)
    expect(older).toMatchObject({ readingTimeMinutes: 1, toc: [] })
  })

  it("counts words in Japanese prose without spaces", async () => {
    const { blog } = await createContentIndexes({ root: createContentDirectory(BLOG) })
    const [post] = await blog({ coverSrcSet, locale: "ja-JP" })

    expect(post?.url).toBe("/blog/newer")
    expect(post?.readingTimeMinutes).toBeGreaterThan(1)
  })

  it("dates a post whose frontmatter holds a date", async () => {
    const { blog } = await createContentIndexes({
      root: createContentDirectory({
        [`${BLOG_DIRECTORY}/dated.en-US.mdx`]: `---\ntitle: Dated\nauthor: ${BLOG_AUTHOR.PIOTR_BOROWIECKI}\ndate: !!timestamp 2026-09-01\nupdated: !!timestamp 2026-10-01\n---\n`,
      }),
    })

    await expect(blog({ coverSrcSet, locale: "en-US" })).resolves.toMatchObject([
      { date: "2026-09-01T00:00:00.000Z", updated: "2026-10-01T00:00:00.000Z" },
    ])
  })
})

describe("reading time and table of contents", () => {
  it("estimates one minute per 220 words, and never less than a minute", () => {
    expect(readingTimeMinutes({ content: "word ".repeat(WORDS_PER_MINUTE * 2), locale: "en-US" })).toBe(2)
    expect(readingTimeMinutes({ content: "## Heading only", locale: "en-US" })).toBe(1)
  })

  it("lists headings with the ids the compiled page gives them", async () => {
    await expect(tableOfContents("## One\n\n### Two [#custom]\n")).resolves.toStrictEqual([
      { depth: 2, title: "One", url: "#one" },
      { depth: 3, title: "Two", url: "#custom" },
    ])
  })
})

describe("search index", () => {
  it("indexes each locale's pages on their own, with their breadcrumbs, headings and text", async () => {
    const { search } = await createContentIndexes({ root: createContentDirectory(DOCS) })
    const [english, polish] = await Promise.all([search("en-US"), search("pl-PL")])

    await expect(searchWith({ exported: english, query: "dependencies" })).resolves.toMatchObject([
      { breadcrumbs: ["Documentation", "Guide"], content: "Install", type: "page", url: "/docs/guide/install" },
      { content: "Clone the starter and install dependencies.", type: "text", url: "/docs/guide/install#clone-the-repository" },
    ])
    await expect(searchWith({ exported: english, query: "zależności" })).resolves.toStrictEqual([])
    await expect(searchWith({ exported: polish, query: "zależności" })).resolves.toMatchObject([
      { breadcrumbs: ["Dokumentacja", "Przewodnik"], content: "Instalacja", url: "/docs/guide/install" },
      { content: "Sklonuj starter i zainstaluj zależności.", type: "text" },
    ])
    await expect(searchWith({ exported: english, query: "unlisted" })).resolves.toMatchObject([
      { breadcrumbs: [], content: "Unlisted", url: "/docs/unlisted" },
    ])
  })

  it("links a numbered heading of a docs page by the id of its step, without its number, as the page renders it", async () => {
    const { search } = await createContentIndexes({
      root: createContentDirectory({
        ...DOCS,
        [`${DOCS_DIRECTORY}/guide/install.en-US.mdx`]: mdx({
          body: "## 1. Clone the repository\n\nClone the starter first.\n",
          frontmatter: { title: "Install" },
        }),
      }),
    })

    await expect(searchWith({ exported: await search("en-US"), query: "clone" })).resolves.toMatchObject([
      { content: "Install", type: "page", url: "/docs/guide/install" },
      { content: "Clone the repository", type: "heading", url: "/docs/guide/install#clone-the-repository" },
      { content: "Clone the starter first.", type: "text", url: "/docs/guide/install#clone-the-repository" },
    ])
  })

  it("finds a word that every JavaScript object has as a property, such as constructor, by its first letters", async () => {
    const { search } = await createContentIndexes({
      root: createContentDirectory({
        ...DOCS,
        [`${DOCS_DIRECTORY}/guide/install.en-US.mdx`]: mdx({ body: "Call the constructor once.\n", frontmatter: { title: "Install" } }),
      }),
    })

    await expect(searchWith({ exported: await search("en-US"), query: "con" })).resolves.toMatchObject([
      { content: "Install", type: "page", url: "/docs/guide/install" },
      { content: "Call the constructor once.", type: "text", url: "/docs/guide/install" },
    ])
  })
})

describe("breadcrumbs", () => {
  it("names a page by the folders and separators above it, like Fumadocs search", () => {
    const install = { name: "Install", type: "page" as const, url: "/docs/guide/install" }
    const overview = { name: "Overview", type: "page" as const, url: "/docs/guide" }
    const breadcrumbs = collectBreadcrumbs({
      folder: {
        children: [
          { name: "Start", type: "page", url: "/docs" },
          { name: "Basics", type: "separator" },
          { children: [install], index: overview, name: "Guide", type: "folder" },
          { name: "", type: "separator" },
          { children: [{ name: "Deep", type: "page", url: "/docs/deep" }], name: "", type: "folder" },
          { name: "Again", type: "page", url: "/docs" },
        ],
        name: "Documentation",
      },
    })

    expect(Object.fromEntries(breadcrumbs)).toStrictEqual({
      "/docs": ["Documentation"],
      "/docs/deep": ["Documentation"],
      "/docs/guide": ["Documentation", "Basics", "Guide"],
      "/docs/guide/install": ["Documentation", "Basics", "Guide"],
    })
  })
})
