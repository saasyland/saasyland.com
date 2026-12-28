import { globSync } from "node:fs"

import { BUILD } from "~/src/modules/_core/constants/build"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

export const listPrerenderedPages = (directory: string = BUILD.CLIENT_DIRECTORY): string[] => {
  const pages = globSync("**/index.html", { cwd: directory }).toSorted(codeUnitOrder)

  if (pages.length === 0) {
    throw new Error(`No prerendered pages found under ${directory}.`)
  }

  return pages
}
