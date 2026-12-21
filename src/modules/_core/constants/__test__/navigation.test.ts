import { readFileSync } from "node:fs"
import { expect, it } from "vite-plus/test"

import { NAVIGATION_PROGRESS_DELAY_MS } from "~/src/modules/_core/constants/navigation"

const STYLESHEET = readFileSync("src/presentation/styles/globals.css", "utf8")

it.each(["navigation-progress", "navigation-progress-reveal"])("starts the %s animation after the navigation progress delay", (name) => {
  expect(STYLESHEET).toMatch(new RegExp(`--animate-${name}: ${name} [^;]+ ${String(NAVIGATION_PROGRESS_DELAY_MS)}ms both;`, "u"))
})
