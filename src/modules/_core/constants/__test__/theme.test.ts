import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { THEME } from "~/src/modules/_core/constants/theme"

const STYLESHEET = readFileSync("src/presentation/styles/globals.css", "utf8")

const tokenOf = ({ name, selector }: { readonly name: string; readonly selector: string }): string | undefined => {
  const block = STYLESHEET.slice(STYLESHEET.indexOf(`\n${selector}`))

  return new RegExp(`--${name}: (?<value>[^;]+);`, "u").exec(block.slice(0, block.indexOf("}")))?.groups?.["value"]
}

describe("the theme colours", () => {
  it.each([
    [THEME.NAME.LIGHT, ":root {"],
    [THEME.NAME.DARK, ".dark,"],
  ] as const)("names the %s scheme's background and foreground as globals.css declares them", (scheme, selector) => {
    expect({
      background: tokenOf({ name: "background", selector }),
      foreground: tokenOf({ name: "foreground", selector }),
    }).toStrictEqual(THEME.COLORS[scheme])
  })
})
