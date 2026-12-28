import { render } from "@testing-library/react"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Button } from "react-aria-components"
import { describe, expect, it, vi } from "vite-plus/test"

import { REACT_ARIA } from "~/src/integrations/react-aria/react-aria.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

const STYLESHEET = readFileSync(join(import.meta.dirname, "../../../presentation/styles/globals.css"), "utf8")

const withoutWhitespace = (css: string): string => css.replaceAll(/\s+/gu, "")

describe("the style rule of React Aria", () => {
  it("holds the rule React Aria inserts, under the id it looks for before it inserts one", () => {
    vi.stubEnv("NODE_ENV", ENVIRONMENT.NAME.PRODUCTION)
    render(<Button>Press</Button>)

    const inserted = document.head.querySelectorAll("style")

    expect(Array.from(inserted, ({ id, textContent }) => ({ css: withoutWhitespace(textContent), id }))).toStrictEqual([
      { css: withoutWhitespace(`@layer{${REACT_ARIA.PRESS_STYLE.RULE}}`), id: REACT_ARIA.PRESS_STYLE.ID },
    ])
  })

  it("puts the rule in the layer the stylesheet declares first, so every other layer beats it", () => {
    expect(STYLESHEET.startsWith(`@layer ${REACT_ARIA.PRESS_STYLE.LAYER};\n`)).toBe(true)
  })
})
