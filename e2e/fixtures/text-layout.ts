import type { Locator } from "@playwright/test"

const MIN_BOX_PX = 2
const OVERLAP_SHARE = 0.4
const MEASURE = {
  CLIPPING: ["clip", "hidden"],
  ICON_MAX_PX: 32,
  OVERLAY: ["absolute", "fixed", "sticky"],
  SAMPLE_LENGTH: 40,
  SCROLLING: ["auto", "scroll"],
  TRUNCATED_BELOW_PX: 48,
}

interface Box {
  readonly bottom: number
  readonly clipped: boolean
  readonly label: string
  readonly lastInside: number
  readonly left: number
  readonly place: number
  readonly right: number
  readonly stuck: boolean
  readonly top: number
}

const measureLayout = (scope: Locator) =>
  scope.evaluate((root, limits) => {
    const elements = [root, ...root.querySelectorAll("*")]
    const places = new Map(elements.map((element, place) => [element, place]))

    const slotOf = (element: Element): string => {
      if (element instanceof HTMLElement) {
        const { slot } = element.dataset

        return slot ? `[${slot}]` : ""
      }

      return ""
    }

    const labelOf = ({ element, text }: { readonly element: Element; readonly text: string }): string =>
      `${element.tagName.toLowerCase()}${slotOf(element)} "${text.trim().slice(0, limits.SAMPLE_LENGTH)}"`

    const pathUp = ({ end, start }: { readonly end?: Element; readonly start: Element | null }): Element[] => {
      const path: Element[] = []
      for (let node = start; node && node !== end; node = node.parentElement) {
        path.push(node)
      }

      return path
    }

    const isShown = (element: Element): boolean =>
      element.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true }) &&
      element.getClientRects().length > 0 &&
      !pathUp({ start: element }).some((node) => node.classList.contains("sr-only") || getComputedStyle(node).clipPath === "inset(50%)")

    const isScroller = (style: CSSStyleDeclaration): boolean =>
      limits.SCROLLING.includes(style.overflowX) && style.scrollbarWidth !== "none"

    const clipOf = ({ element, line }: { readonly element: Element; readonly line: DOMRect }) => {
      let { bottom, left, right, top } = line
      let clipped = false
      let reachable = false
      left = Math.max(left, 0)
      right = Math.min(right, document.documentElement.clientWidth)
      for (const node of pathUp({ end: document.documentElement, start: element })) {
        const style = getComputedStyle(node)
        if (style.overflowX !== "visible" || style.overflowY !== "visible") {
          const frame = node.getBoundingClientRect()
          const cuts = line.left < frame.left - 1 || line.right > frame.right + 1
          const intended =
            style.textOverflow === "ellipsis" || style.maskImage !== "none" || node.getAnimations({ subtree: true }).length > 0
          clipped ||= cuts && !reachable && !intended && (limits.CLIPPING.includes(style.overflowX) || !isScroller(style))
          reachable ||= isScroller(style) || (cuts && intended)
          left = Math.max(left, frame.left)
          right = Math.min(right, frame.right)
          top = Math.max(top, frame.top)
          bottom = Math.min(bottom, frame.bottom)
        }
      }

      return { bottom, clipped, left, right, top }
    }

    const boxesOf = ({
      element,
      lines,
      text,
    }: {
      readonly element: Element
      readonly lines: readonly DOMRect[]
      readonly text: string
    }) => {
      const place = places.get(element) ?? 0
      const label = labelOf({ element, text })
      const lastInside = place + element.querySelectorAll("*").length
      const stuck = pathUp({ end: root, start: element }).some((node) => getComputedStyle(node).position === "sticky")

      return lines.map((line) => ({ ...clipOf({ element, line }), label, lastInside, place, stuck }))
    }

    const textNodes = (): Node[] => {
      const nodes: Node[] = []
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        nodes.push(walker.currentNode)
      }

      return nodes
    }

    const linesOf = (node: Node) => {
      const text = node.textContent ?? ""

      const element = node.parentElement
      if (Boolean(text.trim()) && element && isShown(element)) {
        const range = document.createRange()
        range.selectNodeContents(node)

        return boxesOf({ element, lines: [...range.getClientRects()], text })
      }

      return []
    }

    const isOverlayControl = (icon: Element): boolean =>
      pathUp({ end: root, start: icon.closest("a, button") }).some((node) => limits.OVERLAY.includes(getComputedStyle(node).position))

    const isTruncated = (element: Element): boolean =>
      isShown(element) &&
      getComputedStyle(element).textOverflow === "ellipsis" &&
      element.scrollWidth > element.clientWidth + 1 &&
      element.clientWidth < limits.TRUNCATED_BELOW_PX

    return {
      icons: [...root.querySelectorAll("svg")]
        .filter((icon) => isShown(icon) && icon.getBoundingClientRect().width <= limits.ICON_MAX_PX && !isOverlayControl(icon))
        .flatMap((element) =>
          boxesOf({ element, lines: [element.getBoundingClientRect()], text: element.getAttribute("class") ?? "icon" }),
        ),
      pageWidth: document.documentElement.scrollWidth,
      texts: textNodes().flatMap((node) => linesOf(node)),
      truncated: elements.filter((element) => isTruncated(element)).map((element) => labelOf({ element, text: element.textContent })),
      windowWidth: document.documentElement.clientWidth,
    }
  }, MEASURE)

const isVisible = ({ bottom, left, right, top }: Box): boolean => right - left > MIN_BOX_PX && bottom - top > MIN_BOX_PX

const isWithin = ({ inner, outer }: { readonly inner: Box; readonly outer: Box }): boolean =>
  inner.place >= outer.place && inner.place <= outer.lastInside

const collides = ({ first, second }: { readonly first: Box; readonly second: Box }): boolean => {
  if (first.stuck !== second.stuck || isWithin({ inner: first, outer: second }) || isWithin({ inner: second, outer: first })) {
    return false
  }

  const height = Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top)
  const width = Math.min(first.right, second.right) - Math.max(first.left, second.left)

  return width > MIN_BOX_PX && height > Math.min(first.bottom - first.top, second.bottom - second.top) * OVERLAP_SHARE
}

export const textLayoutProblems = async (scope: Locator) => {
  const { icons, pageWidth, texts, truncated, windowWidth } = await measureLayout(scope)
  const lines = texts.filter((line) => isVisible(line))
  const boxes = [...lines, ...icons.filter((icon) => isVisible(icon))]
  const clipped = lines.filter((line) => line.clipped).map(({ label }) => label)
  const overlaps = lines.flatMap((first, index) =>
    boxes
      .slice(index + 1)
      .filter((second) => collides({ first, second }))
      .map((second) => `${first.label} overlaps ${second.label}`),
  )
  const overflow = pageWidth > windowWidth ? [`the page is ${pageWidth - windowWidth}px wider than the window`] : []

  return { clipped: [...new Set(clipped)], overflow, overlaps: [...new Set(overlaps)], truncated }
}
