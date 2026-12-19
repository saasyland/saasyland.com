import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { classFixes } from "~/src/platform/lint/tailwind-plugin"

const APPLY_RULE = /@apply\s(?<classes>[^;]*);/gu

const MDX_CLASS_NAME = /className="(?<classes>[^"]*)"/gu

interface ClassSource {
  readonly files: readonly string[]
  readonly pattern: RegExp
}

const STYLESHEETS: ClassSource = { files: globSync("src/**/*.css"), pattern: APPLY_RULE }

const PAGES: ClassSource = { files: globSync("content/**/*.mdx"), pattern: MDX_CLASS_NAME }

const nonCanonical = ({ files, pattern }: ClassSource): string[] =>
  files.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(pattern)]
      .flatMap(({ groups }) => classFixes(groups?.["classes"] ?? ""))
      .map(({ from, to }) => `${file}: write ${from} as ${to}`),
  )

describe("Tailwind classes the linter cannot read", () => {
  it("writes every class in a stylesheet's @apply in its canonical form", () => {
    expect(nonCanonical(STYLESHEETS)).toStrictEqual([])
  })

  it("writes every className of the docs and the blog in its canonical form", () => {
    expect(nonCanonical(PAGES)).toStrictEqual([])
  })
})
