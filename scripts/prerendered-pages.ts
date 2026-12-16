import { Glob } from "bun"

import { CLIENT_DIR } from "~/src/platform/build-output"

import { codeUnitOrder } from "~/src/lib/sort-order"

export const listPrerenderedPages = (): string[] => {
  const pages = [...new Glob("**/index.html").scanSync(CLIENT_DIR)].toSorted(codeUnitOrder)

  if (pages.length === 0) {
    throw new Error(`No prerendered pages found under ${CLIENT_DIR}.`)
  }

  return pages
}
