import { CHANGELOG_PAGES } from "virtual:changelog-pages"
import { describe, expect, it } from "vite-plus/test"

import {
  loadChangelogContent,
  loadedChangelogContent,
  preloadChangelogContent,
} from "~/src/integrations/fumadocs/fumadocs.changelog-content"

const [FIRST_PATH = "", SECOND_PATH = ""] = Object.keys(CHANGELOG_PAGES)

describe("the content of a changelog page", () => {
  it("starts the import of a page once, however often the page is asked for", () => {
    expect(loadChangelogContent(FIRST_PATH)).toBe(loadChangelogContent(FIRST_PATH))
  })

  it("keeps the page a route preloaded, so the changelog renders without waiting", async () => {
    expect(loadedChangelogContent(SECOND_PATH)).toBeUndefined()

    await preloadChangelogContent(SECOND_PATH)

    expect(loadedChangelogContent(SECOND_PATH)).toBe(await loadChangelogContent(SECOND_PATH))
  })

  it("refuses a page the changelog does not have", async () => {
    await expect(preloadChangelogContent("en-US/99.mdx")).rejects.toThrow("No changelog page at en-US/99.mdx")
  })
})
