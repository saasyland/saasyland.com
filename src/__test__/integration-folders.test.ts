import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const PAGE = "content/docs/architecture/integrations-layer.en-US.mdx"
const INTEGRATIONS = "src/integrations"
const TEST_FOLDER = "__test__"
const SOURCE_EXTENSION = /\.tsx?$/u
const TABLE_ROW = /^\| `(?<folder>[^`]+)` +\| (?<files>[^|]+)\|/gmu
const LISTED_FILE = /`(?<file>[^`]+)`/gu
const tableRowSchema = zod.object({ files: zod.string(), folder: zod.string() })
const listedFileSchema = zod.object({ file: zod.string() })

const filesIn = (folder: string): string[] =>
  readdirSync(`${INTEGRATIONS}/${folder}`, { withFileTypes: true })
    .filter(({ name }) => name !== TEST_FOLDER)
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name.replace(SOURCE_EXTENSION, "")))
    .toSorted(codeUnitOrder)

const listedFiles = (cell: string): string[] =>
  Array.from(cell.matchAll(LISTED_FILE), ({ groups }) => listedFileSchema.parse(groups).file).toSorted(codeUnitOrder)

const rows = Array.from(readFileSync(PAGE, "utf8").matchAll(TABLE_ROW), ({ groups }) => {
  const { files, folder } = tableRowSchema.parse(groups)

  return [folder, listedFiles(files)] as const
})

describe("the integration folders", () => {
  it("are each listed with every file they hold on the integration folders page", () => {
    const folders = readdirSync(INTEGRATIONS).toSorted(codeUnitOrder)

    expect(rows.map(([folder]) => folder)).toStrictEqual(folders)
    expect(Object.fromEntries(rows)).toStrictEqual(Object.fromEntries(folders.map((folder) => [folder, filesIn(folder)])))
  })
})
