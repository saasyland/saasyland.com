import { describe, expect, it } from "vite-plus/test"

import { compileStylesheet } from "~/src/integrations/tailwindcss/tailwindcss.compile"

const STYLESHEET = "src/presentation/styles/globals.css"
const TRACKING = { CLASS: "tracking-[0.08em]", RULE: "letter-spacing: 0.08em" } as const

describe("compileStylesheet", () => {
  it("builds the rules of the classes it is given on top of the stylesheet's own theme", async () => {
    const stylesheet = await compileStylesheet(STYLESHEET)

    expect(stylesheet.build([])).not.toContain(TRACKING.RULE)

    const css = stylesheet.build([TRACKING.CLASS, "text-ring"])

    expect(css).toContain(TRACKING.RULE)
    expect(css).toContain("color: var(--ring)")
    expect(css).toContain(".field-grid")
  })

  it("refuses a stylesheet that does not exist", async () => {
    await expect(compileStylesheet("src/presentation/styles/missing.css")).rejects.toThrow("missing.css")
  })
})
