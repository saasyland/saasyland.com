import { render } from "@testing-library/react"
import { Button } from "react-aria-components"
import { afterEach, expect, it, vi } from "vite-plus/test"

import { PRESS_STYLE } from "~/src/integrations/react-aria/react-aria.styles"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const withoutWhitespace = (css: string): string => css.replaceAll(/\s+/gu, "")

afterEach(() => {
  vi.unstubAllEnvs()
})

it("is the press style React Aria inserts, under the id it looks for before it inserts one", () => {
  vi.stubEnv("NODE_ENV", ENVIRONMENT.PRODUCTION)
  render(<Button>Press</Button>)

  const inserted = document.head.querySelectorAll("style")

  expect(Array.from(inserted, ({ id, textContent }) => ({ css: withoutWhitespace(textContent), id }))).toStrictEqual([
    { css: withoutWhitespace(PRESS_STYLE.css), id: PRESS_STYLE.id },
  ])
})
