import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const PAGE = "content/docs/architecture/directory-structure.en-US.mdx"
const FENCE = "```"
const SOURCE_ROOT = "src/"
const TEST_FOLDER = "__test__"
const LEVEL_WIDTH = 4
const TREE_LINE = /^(?<indent>[│ ]*)[├└]── (?<name>[\w./-]+)/u
const treeLineSchema = zod.object({ indent: zod.string(), name: zod.string() })

const LISTED_IN_FULL = ["src", "src/lib", "src/presentation", "src/presentation/components/custom"]

const [, tree = ""] = readFileSync(PAGE, "utf8").split(FENCE)
const sourceTree = tree.slice(tree.indexOf(`\n${SOURCE_ROOT}\n`))

const listedFolders = (): string[] => {
  const path = ["src"]
  const folders: string[] = []

  for (const line of sourceTree.split("\n")) {
    const { data, success } = treeLineSchema.safeParse(TREE_LINE.exec(line)?.groups)
    if (success && data.name.endsWith("/")) {
      path.length = data.indent.length / LEVEL_WIDTH + 1
      path.push(data.name.slice(0, -1))
      folders.push(path.join("/"))
    }
  }

  return folders
}

const foldersIn = (parent: string): string[] =>
  readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== TEST_FOLDER)
    .map(({ name }) => `${parent}/${name}`)

describe("the directory structure page", () => {
  it.each(LISTED_IN_FULL)("lists every folder directly in %s", (parent) => {
    const listed = listedFolders().filter((folder) => folder.slice(0, folder.lastIndexOf("/")) === parent)

    expect(listed.toSorted(codeUnitOrder)).toStrictEqual(foldersIn(parent).toSorted(codeUnitOrder))
  })
})
