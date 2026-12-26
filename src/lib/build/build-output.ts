import { getWorkerAssetsDir, getWorkerBundleDir } from "@cloudflare/build-output-utils"
import { globSync } from "node:fs"
import { relative } from "node:path"
import process from "node:process"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const PROJECT_ROOT = process.cwd()

export const CLIENT_DIR = relative(PROJECT_ROOT, getWorkerAssetsDir(PROJECT_ROOT))

export const SERVER_DIR = relative(PROJECT_ROOT, getWorkerBundleDir(PROJECT_ROOT))

export const listPrerenderedPages = (directory = CLIENT_DIR): string[] => {
  const pages = globSync("**/index.html", { cwd: directory }).toSorted(codeUnitOrder)

  if (pages.length === 0) {
    throw new Error(`No prerendered pages found under ${directory}.`)
  }

  return pages
}
