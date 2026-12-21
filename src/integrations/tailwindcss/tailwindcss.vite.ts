import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import type { Plugin } from "vite-plus"
import * as zod from "zod"

import { codeUnitOrder } from "../../lib/sort-order.ts"

const STYLESHEET = /\/src\/presentation\/styles\/globals\.css(?:\?.*)?$/u
const SHADCN_DIRECTORY = "src/presentation/components/shadcn"
const EXCLUSIONS = ".source/tailwind-exclusions.css"
const SOURCE_DIRECTORY = "src"
const TEST_SOURCES = ["src/**/*.{test,spec}.{ts,tsx}", "src/**/__test__/**", "src/platform/testing/**"]
const PRIMITIVE_IMPORT = /~\/src\/presentation\/components\/shadcn\/(?<name>[a-z-]+)["/]/gu
const TAILWIND_IMPORT = '@import "tailwindcss";'
const primitiveImportSchema = zod.object({ name: zod.string() })

const primitiveFiles = ({ name, root }: { readonly name: string; readonly root: string }): string[] =>
  globSync([`${SHADCN_DIRECTORY}/${name}.tsx`, `${SHADCN_DIRECTORY}/${name}/*.tsx`], { cwd: root }).toSorted(codeUnitOrder)

const importedPrimitives = ({ path, root }: { readonly path: string; readonly root: string }): string[] =>
  [...readFileSync(join(root, path), "utf8").matchAll(PRIMITIVE_IMPORT)].map(({ groups }) => primitiveImportSchema.parse(groups).name)

const usedPrimitives = (root: string): Set<string> => {
  const sources = globSync(`${SOURCE_DIRECTORY}/**/*.{ts,tsx}`, { cwd: root, exclude: [...TEST_SOURCES, `${SHADCN_DIRECTORY}/**`] })
  const used = new Set(sources.flatMap((path) => importedPrimitives({ path, root })))

  for (const name of used) {
    for (const dependency of primitiveFiles({ name, root }).flatMap((path) => importedPrimitives({ path, root }))) {
      used.add(dependency)
    }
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
  const path = join(root, EXCLUSIONS)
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
      `@import "${relative(directory, join(root, EXCLUSIONS))}";`,
    ].join("\n"),
  )
}

export const tailwindSourcesPlugin = (): Plugin => {
  let root = ""

  return {
    configResolved: ({ root: projectRoot }) => {
      root = projectRoot
    },

    enforce: "pre",
    name: "tailwind-sources",
    transform: {
      filter: { id: STYLESHEET },
      handler: (code, id) => scanApplicationSources({ css: code, root, stylesheet: id.replace(/\?.*/u, "") }),
      order: "pre",
    },
  }
}

export const tailwindcssVitePlugins = async () => {
  const { default: tailwindcss } = await import("@tailwindcss/vite")

  return [tailwindSourcesPlugin(), tailwindcss()]
}
