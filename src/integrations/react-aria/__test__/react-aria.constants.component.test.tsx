import { render } from "@testing-library/react"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { Button } from "react-aria-components"
import { afterEach, expect, it, vi } from "vite-plus/test"

import { PRESS_STYLE } from "~/src/integrations/react-aria/react-aria.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const STYLESHEET = readFileSync(join(import.meta.dirname, "../../../presentation/styles/globals.css"), "utf8")

const withoutWhitespace = (css: string): string => css.replaceAll(/\s+/gu, "")

afterEach(() => {
  vi.unstubAllEnvs()
})

it("holds the rule React Aria inserts, under the id it looks for before it inserts one", () => {
  vi.stubEnv("NODE_ENV", ENVIRONMENT.PRODUCTION)
  render(<Button>Press</Button>)

  const inserted = document.head.querySelectorAll("style")

  expect(Array.from(inserted, ({ id, textContent }) => ({ css: withoutWhitespace(textContent), id }))).toStrictEqual([
    { css: withoutWhitespace(`@layer{${PRESS_STYLE.rule}}`), id: PRESS_STYLE.id },
  ])
})

it("puts the rule in the layer the stylesheet declares first, so every other layer beats it", () => {
  expect(STYLESHEET.startsWith(`@layer ${PRESS_STYLE.layer};\n`)).toBe(true)
})
