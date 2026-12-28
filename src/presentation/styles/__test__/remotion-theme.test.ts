import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const DARK_BLOCK_PATTERN = /^\.dark[^{]*\{(?<block>[^}]*)\}/mu
const THEME_BLOCK_PATTERN = /^@theme \{(?<block>[^}]*)\}/mu
const TOKEN_PATTERN = /(?<![\w-])--(?<name>[\w-]+):\s*(?<value>[^;\s][^;]*);/gu
const COLOR_PREFIX = "color-"
const VIDEO_COLORS = new Set(["hairline", "hairline-lit"])

const blockTokens = ({ file, pattern }: { readonly file: string; readonly pattern: RegExp }): [string, string][] => {
  const block = pattern.exec(readFileSync(file, "utf8"))?.groups?.["block"] ?? ""

  return [...block.matchAll(TOKEN_PATTERN)].map((match) => [match.groups?.["name"] ?? "", match.groups?.["value"] ?? ""])
}

describe("the theme of the landing videos", () => {
  it("paints the landing videos with the dark theme tokens of the app", () => {
    const appTokens = new Map(blockTokens({ file: "src/presentation/styles/globals.css", pattern: DARK_BLOCK_PATTERN }))
    const videoColors = blockTokens({ file: "remotion/src/styles.css", pattern: THEME_BLOCK_PATTERN })
      .filter(([name]) => name.startsWith(COLOR_PREFIX))
      .map(([name, value]) => [name.slice(COLOR_PREFIX.length), value] as const)
      .filter(([name]) => !VIDEO_COLORS.has(name))

    expect(videoColors).not.toHaveLength(0)
    expect(Object.fromEntries(videoColors)).toStrictEqual(Object.fromEntries(videoColors.map(([name]) => [name, appTokens.get(name)])))
  })
})
