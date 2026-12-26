const PAGE_CONTENT = "main"

const UNREACHABLE_BY_TAB = "-1"

const focusPageContent = (): void => {
  const content = document.querySelector<HTMLElement>(PAGE_CONTENT)
  content?.setAttribute("tabindex", content.getAttribute("tabindex") ?? UNREACHABLE_BY_TAB)
  content?.focus({ preventScroll: true })
}

interface RenderedNavigation {
  readonly fromLocation?: object
  readonly pathChanged: boolean
}

export interface NavigationEvents {
  readonly subscribe: (type: "onRendered", listener: (navigation: RenderedNavigation) => void) => () => void
}

export const moveFocusAfterNavigation = (router: NavigationEvents): (() => void) =>
  router.subscribe("onRendered", ({ fromLocation, pathChanged }) => {
    if (fromLocation && pathChanged) {
      focusPageContent()
    }
  })
