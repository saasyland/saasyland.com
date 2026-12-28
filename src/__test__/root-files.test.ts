import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { systemExecutable } from "~/src/lib/programs/executables"

const PAGE = "content/docs/architecture/directory-structure.en-US.mdx"
const SECTION = "## Root files"
const NEXT_SECTION = "\n## "
const SEPARATOR = "/"
const DOT = "."
const TABLE_ENTRY = /^\| `(?<entry>[^`]+)` +\|/gmu

const trackedFiles = spawnSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["ls-files", "-z"], { encoding: "utf8" })
  .stdout.split("\0")
  .filter(Boolean)

const rootEntryOf = (file: string): string[] => {
  const [first = "", ...rest] = file.split(SEPARATOR)

  if (rest.length === 0) {
    return [first]
  }

  return first.startsWith(DOT) ? [`${first}${SEPARATOR}`] : []
}

const page = readFileSync(PAGE, "utf8")
const sectionStart = page.indexOf(SECTION)
const section = page.slice(sectionStart, page.indexOf(NEXT_SECTION, sectionStart + SECTION.length))

describe("the files at the repository root", () => {
  it("are each listed, with the tool that needs them there, on the directory structure page", () => {
    const atRoot = [...new Set(trackedFiles.flatMap((file) => rootEntryOf(file)))].toSorted(codeUnitOrder)
    const listed = Array.from(section.matchAll(TABLE_ENTRY), ({ groups }) => repositoryZodSchemas.tableEntry.parse(groups).entry).toSorted(
      codeUnitOrder,
    )

    expect(sectionStart).toBeGreaterThan(-1)
    expect(listed).toStrictEqual(atRoot)
  })
})
