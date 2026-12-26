const SCROLL_DIRECTION_THRESHOLD_PX = 24

export const watchScrollDirection = (onFlip: (isScrollingUp: boolean) => void): (() => void) => {
  let isScrollingUp = false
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
      onFlip(isScrollingUp)
    }
  }

  globalThis.addEventListener("scroll", update, { passive: true })

  return () => {
    globalThis.removeEventListener("scroll", update)
  }
}
