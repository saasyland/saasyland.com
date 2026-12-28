import type { Folder, Item } from "fumadocs-core/page-tree"
import { describe, expect, it } from "vite-plus/test"

import { folderEntries, folderIndexPage, folderPages } from "~/src/integrations/fumadocs/fumadocs.tree"

import { ROUTES } from "~/src/routes"

const OVERVIEW: Item = { name: "Project overview", type: "page", url: ROUTES.DOCS.INDEX }
const ROADMAP: Item = { name: "Roadmap", type: "page", url: ROUTES.DOCS.PROJECT.ROADMAP }
const CHANGELOG: Item = { name: "All changes", type: "page", url: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX }
const WITHOUT_INDEX: Folder = { children: [], name: "Drafts", type: "folder" }
const WITH_INDEX: Folder = { children: [], index: CHANGELOG, name: "Changelog", type: "folder" }
const SECTION: Folder = {
  children: [ROADMAP, { type: "separator" }, WITHOUT_INDEX, WITH_INDEX],
  index: OVERVIEW,
  name: "Project",
  type: "folder",
}

describe("the folders of the docs tree", () => {
  it("names a folder's own page by the folder, and finds none in a folder without one", () => {
    expect(folderIndexPage(SECTION)).toStrictEqual({ ...OVERVIEW, name: "Project" })
    expect(folderIndexPage(WITHOUT_INDEX)).toBeUndefined()
  })

  it("lists a folder's pages and folders without the separators between them", () => {
    expect(folderEntries(SECTION)).toStrictEqual([ROADMAP, WITHOUT_INDEX, WITH_INDEX])
  })

  it("lists the pages one level down, with a folder's own page in place of the folder", () => {
    expect(folderPages(SECTION)).toStrictEqual([ROADMAP, { ...CHANGELOG, name: "Changelog" }])
  })
})
