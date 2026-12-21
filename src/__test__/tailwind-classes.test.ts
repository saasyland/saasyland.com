import { globSync, readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vite-plus/test"

import {
  type ClassToken,
  TAILWIND_STYLESHEET,
  type TailwindDesign,
  classTokensIn,
  loadTailwindDesign,
} from "~/src/platform/lint/tailwind-design"

const REPOSITORY_SCAN_TIMEOUT_MS = 20_000

vi.setConfig({ testTimeout: REPOSITORY_SCAN_TIMEOUT_MS })

const siteDesign = await loadTailwindDesign(TAILWIND_STYLESHEET)
const videoDesign = await loadTailwindDesign("./remotion/src/styles.css")

const APPLY_RULE = /@apply\s(?<classes>[^;]*);/gu
const MDX_CLASS_NAME = /className="(?<classes>[^"]*)"/gu
const STRING = /"(?<classes>[^"\n]*)"/gu

interface ClassSource {
  readonly design: TailwindDesign
  readonly files: string
  readonly pattern: RegExp
}

const problemsOf = ({ design, tokens }: { readonly design: TailwindDesign; readonly tokens: readonly ClassToken[] }): string[] => {
  const fixes = design.fixesIn(tokens).map(({ canonical, text }) => `write ${text} as ${canonical}`)

  if (!design.isClassList(tokens)) {
    return fixes
  }

  return [...fixes, ...design.conflictsIn(tokens).map((conflict) => `keep one of ${conflict.join(", ")}`)]
}

const problemsIn = ({ design, files, pattern }: ClassSource): string[] =>
  globSync(files).flatMap((file) =>
    Array.from(readFileSync(file, "utf8").matchAll(pattern), ({ groups }) => classTokensIn(groups?.["classes"] ?? ""))
      .flatMap((tokens) => problemsOf({ design, tokens }))
      .map((problem) => `${file}: ${problem}`),
  )

describe("Tailwind classes the linter does not read", () => {
  it.each([
    { design: siteDesign, files: "src/**/*.css", pattern: APPLY_RULE, source: "a stylesheet's @apply" },
    { design: siteDesign, files: "content/**/*.mdx", pattern: MDX_CLASS_NAME, source: "the docs and the blog" },
    { design: videoDesign, files: "remotion/src/**/*.{ts,tsx}", pattern: STRING, source: "the landing page's videos" },
    { design: videoDesign, files: "remotion/src/**/*.css", pattern: APPLY_RULE, source: "the videos' stylesheet" },
  ])("are canonical and never conflict in $source", ({ design, files, pattern }) => {
    expect(problemsIn({ design, files, pattern })).toStrictEqual([])
  })
})
