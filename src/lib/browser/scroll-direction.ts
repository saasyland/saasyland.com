const SCROLL_DIRECTION_THRESHOLD_PX = 24

let isScrollingUp = false

export const isPageScrollingUp = (): boolean => isScrollingUp

export const watchScrollDirection = (onChange: () => void): (() => void) => {
  let turn = globalThis.scrollY

  const update = (): void => {
    const top = globalThis.scrollY
    const travelled = isScrollingUp ? top - turn : turn - top

    if (travelled < 0) {
      turn = top

      return
    }

    if (travelled > SCROLL_DIRECTION_THRESHOLD_PX) {
      isScrollingUp = !isScrollingUp
      turn = top
      onChange()
    }
  }

  globalThis.addEventListener("scroll", update, { passive: true })

  return () => {
    globalThis.removeEventListener("scroll", update)
    isScrollingUp = false
  }
}
