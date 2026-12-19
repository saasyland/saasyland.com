export const NOTIFICATION_REST = { x: 8, y: 8 } as const

export const isAboveTheNotifications = (element: Element): boolean => {
  const box = element.getBoundingClientRect()
  const covered = [...document.querySelectorAll("[data-sonner-toast]")]
    .map((toast) => toast.getBoundingClientRect())
    .map((toast) => ({
      bottom: Math.min(box.bottom, toast.bottom),
      left: Math.max(box.left, toast.left),
      right: Math.min(box.right, toast.right),
      top: Math.max(box.top, toast.top),
    }))
    .filter((area) => area.right > area.left && area.bottom > area.top)
  if (covered.length === 0) {
    throw new Error(`${String(element.textContent)} overlaps no notification`)
  }

  return covered.every((area) => element.contains(document.elementFromPoint((area.left + area.right) / 2, (area.top + area.bottom) / 2)))
}
