import type { Locator } from "@playwright/test"

export interface BadgeLayout {
  readonly badges: number
  readonly inkOffset: number
  readonly metaDrift: number
  readonly metaRows: number
  readonly titleGaps: readonly number[]
}

export const BADGE_INK_TOLERANCE_PX = 0.5

export const META_ROW_TOLERANCE_PX = 1

export const TITLE_GAP_TOLERANCE_PX = 0.5

export const badgeLayout = (scope: Locator): Promise<BadgeLayout> =>
  scope.evaluate(async (root) => {
    const moving = document.getAnimations().filter((animation) => {
      if (animation.effect instanceof KeyframeEffect && animation.effect.target !== null) {
        const { target } = animation.effect
        const ends = animation.effect.getComputedTiming().iterations !== Number.POSITIVE_INFINITY

        return ends && (target.contains(root) || root.contains(target))
      }

      return false
    })
    await Promise.allSettled(moving.map((animation) => animation.finished))

    const context = document.createElement("canvas").getContext("2d")
    if (context) {
      const isShown = (element: Element): boolean => {
        for (let node: Element | null = element; node; node = node.parentElement) {
          if (getComputedStyle(node).clipPath === "inset(50%)") {
            return false
          }
        }

        return element.getClientRects().length > 0
      }

      const baselineAt = (place: (probe: Element) => void): number => {
        const probe = document.createElement("span")
        probe.style.display = "inline-block"
        place(probe)
        const baseline = probe.getBoundingClientRect().bottom
        probe.remove()

        return baseline
      }

      const capCentre = (element: Element): number => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement
          if (parent && isShown(parent) && (node.textContent ?? "").trim().length > 0) {
            const firstBaseline = baselineAt((probe) => {
              parent.prepend(probe)
            })
            const lastBaseline = baselineAt((probe) => {
              parent.append(probe)
            })
            const style = getComputedStyle(parent)
            context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`

            return (firstBaseline - context.measureText("H").actualBoundingBoxAscent + lastBaseline) / 2
          }
        }

        return Number.NaN
      }

      const centre = (element: Element): number => element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2

      const sharesLine = ({ first, second }: { readonly first: Element; readonly second: Element }): boolean =>
        first.getBoundingClientRect().top < second.getBoundingClientRect().bottom &&
        second.getBoundingClientRect().top < first.getBoundingClientRect().bottom

      const badges = [...root.querySelectorAll("[data-slot=badge]")].filter((badge) => isShown(badge))
      const rows = [...root.querySelectorAll("[data-slot=lesson-meta]")].filter((row) => isShown(row))

      const rowDrift = (row: Element): number => {
        const badge = row.querySelector("[data-slot=badge]")
        if (badge && isShown(badge)) {
          const line = capCentre(badge)
          const items = [...row.querySelectorAll(":scope > :not([data-slot=badge]), :scope > * > :not(svg)")].filter(
            (item) => isShown(item) && item.childElementCount === 0 && sharesLine({ first: item, second: badge }),
          )
          const icons = [...row.querySelectorAll("svg")].filter((icon) => isShown(icon) && sharesLine({ first: icon, second: badge }))

          return Math.max(
            0,
            ...items.map((item) => Math.abs(capCentre(item) - line)),
            ...icons.map((icon) => Math.abs(centre(icon) - line)),
          )
        }

        return 0
      }

      const titleGap = (row: Element): number[] => {
        const title = row.parentElement?.querySelector("[data-slot=lesson-title]")
        if (title) {
          return [row.getBoundingClientRect().top - title.getBoundingClientRect().bottom]
        }

        return []
      }

      return {
        badges: badges.length,
        inkOffset: Math.max(0, ...badges.map((badge) => Math.abs(capCentre(badge) - centre(badge)))),
        metaDrift: Math.max(0, ...rows.map((row) => rowDrift(row))),
        metaRows: rows.length,
        titleGaps: rows.flatMap((row) => titleGap(row)),
      }
    }

    throw new Error("no canvas context to measure type with")
  })
