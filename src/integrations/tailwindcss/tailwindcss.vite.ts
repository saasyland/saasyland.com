import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import type { Plugin } from "vite-plus"

import { codeUnitOrder } from "../../lib/collections/sort-order.ts"
import { addAll } from "../../lib/programs/add-all.ts"
import { TAILWINDCSS } from "./tailwindcss.constants.ts"
import { tailwindcssZodSchemas } from "./tailwindcss.zod.ts"

const primitiveFiles = ({ name, root }: { readonly name: string; readonly root: string }): string[] =>
  globSync([`${TAILWINDCSS.SHADCN_DIRECTORY}/${name}.tsx`, `${TAILWINDCSS.SHADCN_DIRECTORY}/${name}/*.tsx`], { cwd: root }).toSorted(
    codeUnitOrder,
  )

const importedPrimitives = ({ paths, root }: { readonly paths: readonly string[]; readonly root: string }): string[] =>
  paths
    .flatMap((path) => [...readFileSync(join(root, path), "utf8").matchAll(TAILWINDCSS.PRIMITIVE_IMPORT)])
    .map(({ groups }) => tailwindcssZodSchemas.primitiveImport.parse(groups).name)

const usedPrimitives = (root: string): Set<string> => {
  const sources = globSync(`${TAILWINDCSS.SOURCE_DIRECTORY}/**/*.{ts,tsx}`, {
    cwd: root,
    exclude: [...TAILWINDCSS.TEST_SOURCES, `${TAILWINDCSS.SHADCN_DIRECTORY}/**`],
  })
  const used = new Set(importedPrimitives({ paths: sources, root }))

  for (const name of used) {
    addAll({ items: importedPrimitives({ paths: primitiveFiles({ name, root }), root }), to: used })
  }

  return used
}

export const unusedPrimitives = (root: string): string[] => {
  const used = usedPrimitives(root)

  return globSync(`${TAILWINDCSS.SHADCN_DIRECTORY}/*.tsx`, { cwd: root })
    .map((path) => basename(path, ".tsx"))
    .filter((name) => !used.has(name))
    .toSorted(codeUnitOrder)
}

export const writeTailwindExclusions = (root: string): boolean => {
  const path = join(root, TAILWINDCSS.EXCLUSIONS_FILE)
  const exclusions = [...TAILWINDCSS.TEST_SOURCES, ...unusedPrimitives(root).flatMap((name) => primitiveFiles({ name, root }))]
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
    TAILWINDCSS.IMPORT,
    [
      `@import "tailwindcss" source("${relative(directory, join(root, TAILWINDCSS.SOURCE_DIRECTORY))}");`,
      `@import "${relative(directory, join(root, TAILWINDCSS.EXCLUSIONS_FILE))}";`,
    ].join("\n"),
  )
}

export const tailwindSourcesPlugin = (): Plugin => ({
  enforce: "pre",
  name: "tailwind-sources",
  transform: {
    filter: { id: TAILWINDCSS.STYLESHEET_REQUEST },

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
