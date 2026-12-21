import type { Page } from "@playwright/test"

export const sidewaysOverflow = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const TOLERANCE_PX = 1
    const SAMPLE_LENGTH = 40
    const SCROLLING = new Set(["auto", "scroll"])
    const CONTROLS = "a, button, input, select, summary, textarea"
    const width = document.documentElement.clientWidth

    const isOutside = (rect: DOMRect): boolean => rect.right > width + TOLERANCE_PX || rect.left < -TOLERANCE_PX

    const isHiddenByClip = (style: CSSStyleDeclaration): boolean => style.clipPath === "inset(50%)"

    const isIntendedClip = ({ node, style }: { readonly node: Element; readonly style: CSSStyleDeclaration }): boolean =>
      style.textOverflow === "ellipsis" || style.maskImage !== "none" || node.getAnimations({ subtree: true }).length > 0

    const isContained = ({ readable, start }: { readonly readable: boolean; readonly start: Element | null }): boolean => {
      for (let node = start; node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node)
        if (isHiddenByClip(style)) {
          return true
        }

        const scrolls = SCROLLING.has(style.overflowX)

        const clips = style.overflowX !== "visible" || style.contain.includes("paint")
        if (clips && !isOutside(node.getBoundingClientRect()) && (scrolls || !readable || isIntendedClip({ node, style }))) {
          return true
        }
      }

      return false
    }

    const isShown = (element: Element): boolean =>
      element.checkVisibility({ visibilityProperty: true }) && element.getClientRects().length > 0

    const slotOf = (element: Element): string => {
      if (!(element instanceof HTMLElement)) {
        return ""
      }

      const { slot = "" } = element.dataset

      return slot === "" ? "" : `[${slot}]`
    }

    const label = ({ element, rect }: { readonly element: Element; readonly rect: DOMRect }): string => {
      const text = element.textContent.trim().slice(0, SAMPLE_LENGTH)

      return `${element.tagName.toLowerCase()}${slotOf(element)} "${text}" spans ${String(Math.round(rect.left))} to ${String(Math.round(rect.right))}px`
    }

    const wide = [...document.body.querySelectorAll("*")].filter(
      (element) =>
        isShown(element) &&
        isOutside(element.getBoundingClientRect()) &&
        !isContained({ readable: element.matches(CONTROLS), start: element.parentElement }),
    )
    const innermost = wide.filter((element) => !wide.some((other) => other !== element && element.contains(other)))

    const lines: string[] = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement
      if (element && (node.textContent ?? "").trim() !== "" && isShown(element)) {
        const range = document.createRange()
        range.selectNodeContents(node)

        const line = [...range.getClientRects()].find((rect) => isOutside(rect))
        if (line && !isContained({ readable: true, start: element })) {
          lines.push(`text of ${label({ element, rect: line })}`)
        }
      }
    }

    const { scrollWidth } = document.documentElement
    const scrolls = scrollWidth > width ? [`the page scrolls ${String(scrollWidth - width)}px sideways`] : []

    return [...scrolls, ...innermost.map((element) => label({ element, rect: element.getBoundingClientRect() })), ...new Set(lines)]
  })
