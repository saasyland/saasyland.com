import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vite-plus/test"

import { THEME } from "~/src/presentation/theme"

const STYLESHEET = readFileSync(join(import.meta.dirname, "../../styles/globals.css"), "utf8")

const tokenOf = ({ name, selector }: { readonly name: string; readonly selector: string }): string | undefined => {
  const block = STYLESHEET.slice(STYLESHEET.indexOf(`\n${selector}`))

  return new RegExp(`--${name}: (?<value>[^;]+);`, "u").exec(block.slice(0, block.indexOf("}")))?.groups?.["value"]
}

it.each([
  ["light", ":root {"],
  ["dark", ".dark,"],
] as const)("names the %s scheme's background and foreground as globals.css declares them", (scheme, selector) => {
  expect({
    background: tokenOf({ name: "background", selector }),
    foreground: tokenOf({ name: "foreground", selector }),
  }).toStrictEqual(THEME.COLORS[scheme])
})
