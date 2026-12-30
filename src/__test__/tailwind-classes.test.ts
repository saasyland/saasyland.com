import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { TAILWINDCSS } from "~/src/integrations/tailwindcss/tailwindcss.constants"

import { loadTailwindDesign } from "~/src/lib/testing/lib/tailwind-design"

const siteDesign = await loadTailwindDesign(TAILWINDCSS.STYLESHEET)
const videoDesign = await loadTailwindDesign("./remotion/src/styles.css")

const APPLY_RULE = /@apply\s(?<classes>[^;]*);/gu
const MDX_CLASS_NAME = /className="(?<classes>[^"]*)"/gu
const STRING = /"(?<classes>[^"\n]*)"/gu
const TEMPLATE_TEXT = /[`}](?<classes>[^`"$\n]*)/gu

const problemsIn = ({
  design,
  file,
  pattern,
}: {
  readonly design: typeof siteDesign
  readonly file: string
  readonly pattern: RegExp
}): string[] =>
  Array.from(readFileSync(file, "utf8").matchAll(pattern), ({ groups }) => groups?.["classes"] ?? "")
    .flatMap((classes) => design.problemsIn(classes))
    .map((problem) => `${file}: ${problem}`)

describe("Tailwind classes", () => {
  it.each([
    { design: siteDesign, files: "src/[a-z]*/**/*.{ts,tsx}", pattern: STRING, source: "the site's code" },
    { design: siteDesign, files: "src/[a-z]*/**/*.{ts,tsx}", pattern: TEMPLATE_TEXT, source: "the site's template strings" },
    { design: siteDesign, files: "src/**/*.css", pattern: APPLY_RULE, source: "a stylesheet's @apply" },
    { design: siteDesign, files: "content/**/*.mdx", pattern: MDX_CLASS_NAME, source: "the docs and the blog" },
    { design: videoDesign, files: "remotion/src/**/*.{ts,tsx}", pattern: STRING, source: "the landing page's videos" },
    { design: videoDesign, files: "remotion/src/**/*.css", pattern: APPLY_RULE, source: "the videos' stylesheet" },
  ])("are canonical and never conflict in $source", { timeout: 30_000 }, ({ design, files, pattern }) => {
    expect(globSync(files).flatMap((file) => problemsIn({ design, file, pattern }))).toStrictEqual([])
  })

  it("are reported when Tailwind writes one another way or two of a list set the same property", () => {
    expect(siteDesign.problemsIn("p-[3px]")).toStrictEqual(["write p-[3px] as p-0.75"])
    expect(siteDesign.problemsIn("flex p-2 md:p-2 p-4")).toStrictEqual(["keep one of p-2, p-4"])
    expect(siteDesign.problemsIn("a sentence about p-2 and p-4")).toStrictEqual([])
  })
})
