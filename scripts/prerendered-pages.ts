import { Glob } from "bun"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { CLIENT_DIR } from "~/scripts/build-output"

export const listPrerenderedPages = (): string[] => {
  const pages = [...new Glob("**/index.html").scanSync(CLIENT_DIR)].toSorted(codeUnitOrder)

  if (pages.length === 0) {
    throw new Error(`No prerendered pages found under ${CLIENT_DIR}.`)
  }

  return pages
}
