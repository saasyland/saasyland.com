import type { Router } from "~/src/integrations/tanstack-router/router.types"

const PAGE_CONTENT = "main"

const UNREACHABLE_BY_TAB = "-1"

const focusPageContent = (): void => {
  const content = document.querySelector<HTMLElement>(PAGE_CONTENT)
  content?.setAttribute("tabindex", content.getAttribute("tabindex") ?? UNREACHABLE_BY_TAB)
  content?.focus({ preventScroll: true })
}

export const moveFocusAfterNavigation = (router: Router["events"]): (() => void) =>
  router.subscribe("onRendered", ({ fromLocation, pathChanged }) => {
    if (fromLocation && pathChanged) {
      focusPageContent()
    }
  })
