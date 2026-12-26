import { initAdvancedSearch } from "fumadocs-core/search/server"
import { describe, expect, it } from "vite-plus/test"

import { openSearchIndex, searchIndex } from "~/src/integrations/fumadocs/fumadocs.search-index"

const PASSAGES_PER_PAGE = 8

const page = ({ contents = [], title, url }: { readonly contents?: readonly string[]; readonly title: string; readonly url: string }) => ({
  breadcrumbs: ["Documentation"],
  id: url,
  structuredData: { contents: contents.map((content) => ({ content, heading: "clone" })), headings: [{ content: "Clone", id: "clone" }] },
  title,
  url,
})

const openIndex = async (pages: readonly ReturnType<typeof page>[]) =>
  openSearchIndex(await Response.json(await initAdvancedSearch({ indexes: [...pages] }).export()).json())

describe("searchIndex", () => {
  it("lists each page that matches with its title and breadcrumbs, followed by the headings and passages that match", async () => {
    const index = await openIndex([
      page({ contents: ["Clone the starter."], title: "Install", url: "/docs/install" }),
      page({ contents: ["Read the logs."], title: "Debug", url: "/docs/debug" }),
    ])

    await expect(searchIndex({ index, query: "starter" })).resolves.toStrictEqual([
      { breadcrumbs: ["Documentation"], content: "Install", id: "/docs/install", type: "page", url: "/docs/install" },
      { content: "Clone the starter.", id: "/docs/install#1", type: "text", url: "/docs/install#clone" },
    ])
  })

  it("lists a page once when only its title matches", async () => {
    const index = await openIndex([page({ title: "Install", url: "/docs/install" })])

    await expect(searchIndex({ index, query: "install" })).resolves.toMatchObject([{ id: "/docs/install", type: "page" }])
  })

  it("lists at most eight passages of a page and no more results than the limit", async () => {
    const contents = Array.from({ length: PASSAGES_PER_PAGE + 1 }, (_, position) => `Starter ${position}`)
    const index = await openIndex([page({ contents, title: "Install", url: "/docs/install" })])

    await expect(searchIndex({ index, query: "starter" })).resolves.toHaveLength(PASSAGES_PER_PAGE + 1)
    await expect(searchIndex({ index, limit: 2, query: "starter" })).resolves.toHaveLength(2)
  })

  it("finds nothing for a word no page holds, and every page for an empty query", async () => {
    const index = await openIndex([page({ title: "Install", url: "/docs/install" }), page({ title: "Debug", url: "/docs/debug" })])

    await expect(searchIndex({ index, query: "zebra" })).resolves.toStrictEqual([])
    await expect(searchIndex({ index, limit: Number.MAX_SAFE_INTEGER, query: "" })).resolves.toMatchObject(
      expect.arrayContaining([expect.objectContaining({ content: "Install" }), expect.objectContaining({ content: "Debug" })]),
    )
  })
})
