import { REACT_ARIA } from "~/src/integrations/react-aria/react-aria.constants"

import { PUBLIC_PAGES } from "~/e2e/data/public-pages"
import { expect, test } from "~/e2e/fixtures/test"
import { BasePage } from "~/e2e/pages/base-page"

const SONNER_TOASTER = "[data-sonner-toaster]"

test.describe("React Aria's press style", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} arrives in the HTML, so hydration inserts no style, and touch-none still beats it`, async ({ page, request }) => {
      const response = await request.get(path)
      const html = await response.text()

      expect(html).toContain(
        `<style id="${REACT_ARIA.PRESS_STYLE.ID}">@layer ${REACT_ARIA.PRESS_STYLE.LAYER}{${REACT_ARIA.PRESS_STYLE.RULE}}</style>`,
      )

      await new BasePage(page).open(path)

      const pressStyles = await page.evaluate(
        (id) =>
          [...document.querySelectorAll("style")].filter(
            (style) => style.id === id || style.textContent.includes("data-react-aria-pressable"),
          ).length,
        REACT_ARIA.PRESS_STYLE.ID,
      )
      const touchActions = await page.evaluate(() => {
        const touchActionOf = (setUp: (element: HTMLDivElement) => void): string => {
          const element = document.createElement("div")
          setUp(element)
          document.body.append(element)
          const { touchAction } = getComputedStyle(element)
          element.remove()

          return touchAction
        }

        return {
          pressRule: touchActionOf((element) => {
            element.style.touchAction = "pan-x pan-y pinch-zoom"
          }),
          pressable: touchActionOf((element) => {
            element.dataset["reactAriaPressable"] = "true"
          }),
          pressableWithTouchNone: touchActionOf((element) => {
            element.dataset["reactAriaPressable"] = "true"
            element.className = "touch-none"
          }),
        }
      })

      expect(pressStyles).toBe(1)
      expect(touchActions.pressRule).not.toBe("auto")
      expect(touchActions.pressable).toBe(touchActions.pressRule)
      expect(touchActions.pressableWithTouchNone).toBe("none")
    })
  }
})

test.describe("Sonner's styles", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} gets them from its stylesheet and adds no style element for them`, async ({ page }) => {
      await new BasePage(page).open(path)

      const sources = await page.evaluate(
        (selector) => ({
          inline: [...document.querySelectorAll("style")].some(({ textContent }) => textContent.includes(selector)),
          linked: [...document.styleSheets].some(
            (sheet) => typeof sheet.href === "string" && [...sheet.cssRules].some((rule) => rule.cssText.includes(selector)),
          ),
        }),
        SONNER_TOASTER,
      )

      expect(sources).toStrictEqual({ inline: false, linked: true })
    })
  }
})
