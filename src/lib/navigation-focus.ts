const PAGE_CONTENT = "main"

const UNREACHABLE_BY_TAB = "-1"

const focusPageContent = (): void => {
  const content = document.querySelector<HTMLElement>(PAGE_CONTENT)

  if (!content) {
    return
  }

  if (!content.hasAttribute("tabindex")) {
    content.setAttribute("tabindex", UNREACHABLE_BY_TAB)
  }

  content.focus({ preventScroll: true })
}

interface ResolvedNavigation {
  readonly fromLocation?: object
  readonly pathChanged: boolean
}

export interface NavigationEvents {
  readonly subscribe: (type: "onResolved", listener: (navigation: ResolvedNavigation) => void) => () => void
}

export const moveFocusAfterNavigation = (router: NavigationEvents): (() => void) =>
  router.subscribe("onResolved", ({ fromLocation, pathChanged }) => {
    if (fromLocation && pathChanged) {
      focusPageContent()
    }
  })
