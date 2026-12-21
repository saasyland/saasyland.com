import { noop } from "@tanstack/react-query"

import { SITE_MENU_BUTTON_ID, SITE_MENU_ID } from "~/src/modules/_core/constants/element-ids"

export const mobileMenuPanel = (): HTMLElement | null => document.querySelector(`#${SITE_MENU_ID}`)

export const closeMobileMenu = (): void => {
  mobileMenuPanel()?.hidePopover()
}

const hideOutside = (panel: HTMLElement): (() => void) => {
  const hidden: Element[] = []
  let node: Element = panel
  for (let parent = node.parentElement; parent && node !== document.body; node = parent, parent = parent.parentElement) {
    for (const sibling of parent.children) {
      if (sibling !== node && !sibling.hasAttribute("aria-hidden")) {
        sibling.setAttribute("aria-hidden", "true")
        hidden.push(sibling)
      }
    }
  }

  return () => {
    for (const element of hidden) {
      element.removeAttribute("aria-hidden")
    }
  }
}

export const hideOutsideWhileOpen = (panel: HTMLDialogElement): (() => void) => {
  const listening = new AbortController()
  let restoreOutside: () => void = noop

  panel.addEventListener(
    "toggle",
    ({ newState }) => {
      restoreOutside()
      restoreOutside = newState === "open" ? hideOutside(panel) : noop
    },
    { signal: listening.signal },
  )

  return () => {
    listening.abort()
    restoreOutside()
  }
}

export const returnFocusToMenuButton = (panel: HTMLElement): void => {
  const focused = document.activeElement
  if (focused === document.body || panel.contains(focused)) {
    document.querySelector<HTMLElement>(`#${SITE_MENU_BUTTON_ID}`)?.focus()
  }
}
