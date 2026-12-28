import { noop } from "@tanstack/react-query"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { hideOutside } from "~/src/lib/browser/hide-outside"

export const mobileMenuPanel = (): HTMLElement | null => document.querySelector(`#${ELEMENT_IDS.SITE_MENU}`)

export const closeMobileMenu = (): void => {
  mobileMenuPanel()?.hidePopover()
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
    document.querySelector<HTMLElement>(`#${ELEMENT_IDS.SITE_MENU_BUTTON}`)?.focus()
  }
}
