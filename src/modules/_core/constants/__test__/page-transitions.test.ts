import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"

const STYLESHEET = readFileSync("src/presentation/styles/globals.css", "utf8")

describe("the progress bar of a navigation", () => {
  it.each(["navigation-progress", "navigation-progress-reveal"])("starts the %s animation after the navigation progress delay", (name) => {
    expect(STYLESHEET).toMatch(new RegExp(`--animate-${name}: ${name} [^;]+ ${PAGE_TRANSITIONS.PROGRESS_DELAY_MS}ms both;`, "u"))
  })
})
