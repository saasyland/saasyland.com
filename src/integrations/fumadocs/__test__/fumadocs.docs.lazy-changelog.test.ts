import { describe, expect, it, vi } from "vite-plus/test"

import { loadChangelogPage } from "~/src/integrations/fumadocs/fumadocs.docs"
import type { DocsPages } from "~/src/integrations/fumadocs/fumadocs.indexes"

import { CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

const { changelogPagesImported, loadDocsPages } = vi.hoisted(() => ({
  changelogPagesImported: vi.fn<() => void>(),
  loadDocsPages: vi.fn<() => Promise<DocsPages>>(() =>
    Promise.resolve({
      "project/changelog": {
        breadcrumbs: [],
        description: "Notable changes",
        locale: "en-US",
        metaDescription: undefined,
        metaTitle: undefined,
        path: "project/changelog.en-US.mdx",
        pathname: "/docs/project/changelog",
        section: "Project",
        title: "Changelog",
      },
    }),
  ),
}))

vi.mock(import("virtual:changelog-pages"), (importOriginal) => {
  changelogPagesImported()

  return importOriginal()
})
vi.mock(import("virtual:content-indexes"), () => ({ loadDocsPages }))
vi.mock(import("~/src/lib/changelog-content"), () => ({
  preloadChangelogContent: vi.fn<(path: string) => Promise<void>>(() => Promise.resolve()),
}))

describe("changelog page loader", () => {
  it("imports the changelog's days only when an older page of the changelog loads, so the docs pages that share this module go without them", async () => {
    expect(changelogPagesImported).not.toHaveBeenCalled()

    await loadChangelogPage(String(CHANGELOG_FIRST_PAGE + 1))

    expect(changelogPagesImported).toHaveBeenCalledOnce()
  })
})
