import { describe, expect, it } from "vite-plus/test"

import { loadedDocsContent, preloadDocsContent } from "~/src/integrations/fumadocs/fumadocs.docs-content"

describe("the content of a docs page", () => {
  it("keeps the compiled page a route preloaded, so the article renders without waiting", async () => {
    expect(loadedDocsContent("guide.mdx")).toBeUndefined()

    await preloadDocsContent("guide.mdx")

    expect(loadedDocsContent("guide.mdx")).toMatchObject({ toc: [{ title: "Install", url: "#install" }] })
  })

  it("refuses a page that no compiled docs file has", async () => {
    await expect(preloadDocsContent("missing.mdx")).rejects.toThrow("No compiled docs page at missing.mdx")
  })
})
