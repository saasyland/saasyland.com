import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vite-plus/test"

import { NAVIGATION_PROGRESS_DELAY_MS } from "~/src/presentation/theme/timing"

const STYLESHEET = readFileSync(join(import.meta.dirname, "../../styles/globals.css"), "utf8")

it.each(["navigation-progress", "navigation-progress-reveal"])("starts the %s animation after the navigation progress delay", (name) => {
  expect(STYLESHEET).toMatch(new RegExp(`--animate-${name}: ${name} [^;]+ ${String(NAVIGATION_PROGRESS_DELAY_MS)}ms both;`, "u"))
})
