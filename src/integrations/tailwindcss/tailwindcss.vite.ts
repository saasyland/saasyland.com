import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import type { Plugin } from "vite-plus"
import * as zod from "zod"

import { codeUnitOrder } from "../../lib/collections/sort-order.ts"
import { addAll } from "../../lib/programs/add-all.ts"
import {
  EXCLUSIONS_FILE,
  PRIMITIVE_IMPORT,
  SHADCN_DIRECTORY,
  SOURCE_DIRECTORY,
  STYLESHEET_REQUEST,
  TAILWIND_IMPORT,
  TEST_SOURCES,
} from "./tailwindcss.constants.ts"

const primitiveImportSchema = zod.object({ name: zod.string() })

const primitiveFiles = ({ name, root }: { readonly name: string; readonly root: string }): string[] =>
  globSync([`${SHADCN_DIRECTORY}/${name}.tsx`, `${SHADCN_DIRECTORY}/${name}/*.tsx`], { cwd: root }).toSorted(codeUnitOrder)

const importedPrimitives = ({ paths, root }: { readonly paths: readonly string[]; readonly root: string }): string[] =>
  paths
    .flatMap((path) => [...readFileSync(join(root, path), "utf8").matchAll(PRIMITIVE_IMPORT)])
    .map(({ groups }) => primitiveImportSchema.parse(groups).name)

const usedPrimitives = (root: string): Set<string> => {
  const sources = globSync(`${SOURCE_DIRECTORY}/**/*.{ts,tsx}`, { cwd: root, exclude: [...TEST_SOURCES, `${SHADCN_DIRECTORY}/**`] })
  const used = new Set(importedPrimitives({ paths: sources, root }))

  for (const name of used) {
    addAll({ items: importedPrimitives({ paths: primitiveFiles({ name, root }), root }), to: used })
  }

  return used
}

export const unusedPrimitives = (root: string): string[] => {
  const used = usedPrimitives(root)

  return globSync(`${SHADCN_DIRECTORY}/*.tsx`, { cwd: root })
    .map((path) => basename(path, ".tsx"))
    .filter((name) => !used.has(name))
    .toSorted(codeUnitOrder)
}

export const writeTailwindExclusions = (root: string): boolean => {
  const path = join(root, EXCLUSIONS_FILE)
  const exclusions = [...TEST_SOURCES, ...unusedPrimitives(root).flatMap((name) => primitiveFiles({ name, root }))]
    .map((file) => `@source not "${relative(dirname(path), join(root, file))}";\n`)
    .join("")

  if (existsSync(path) && readFileSync(path, "utf8") === exclusions) {
    return false
  }

  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, exclusions)

  return true
}

export const scanApplicationSources = ({
  css,
  root,
  stylesheet,
}: {
  readonly css: string
  readonly root: string
  readonly stylesheet: string
}): string => {
  writeTailwindExclusions(root)

  const directory = dirname(stylesheet)

  return css.replace(
    TAILWIND_IMPORT,
    [
      `@import "tailwindcss" source("${relative(directory, join(root, SOURCE_DIRECTORY))}");`,
      `@import "${relative(directory, join(root, EXCLUSIONS_FILE))}";`,
    ].join("\n"),
  )
}

export const tailwindSourcesPlugin = (): Plugin => ({
  enforce: "pre",
  name: "tailwind-sources",
  transform: {
    filter: { id: STYLESHEET_REQUEST },

    handler(code, id) {
      return scanApplicationSources({ css: code, root: this.environment.config.root, stylesheet: id.replace(/\?.*/u, "") })
    },

    order: "pre",
  },
})

export const tailwindcssVitePlugins = async () => {
  const tailwindcss = await import("@tailwindcss/vite")

  return [tailwindSourcesPlugin(), tailwindcss.default()]
}
