import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import type { Router } from "~/src/integrations/tanstack-router/router.types"

import { moveFocusAfterNavigation } from "~/src/lib/navigation/navigation-focus"

const routerReporting = () => {
  const unsubscribe = vi.fn<() => void>()
  const subscribe = vi.fn<Router["events"]["subscribe"]>().mockReturnValue(unsubscribe)

  return {
    render: (event: Readonly<{ fromLocation?: object; pathChanged: boolean }>) => {
      for (const [, listener] of subscribe.mock.calls) {
        listener(event)
      }
    },

    router: { subscribe },
    unsubscribe,
  }
}

const pageWith = (markup: string): void => {
  document.body.innerHTML = markup
}

afterEach(() => {
  document.body.replaceChildren()
})

describe(moveFocusAfterNavigation, () => {
  it("moves focus from the link that was pressed to the new page's content once the path has changed", () => {
    pageWith('<header><a href="/">Home</a></header><main><h1>Features</h1></main>')
    const { render, router } = routerReporting()
    moveFocusAfterNavigation(router)
    document.querySelector<HTMLAnchorElement>("a")?.focus()

    render({ fromLocation: {}, pathChanged: true })

    expect(document.activeElement).toBe(document.querySelector("main"))
    expect(document.querySelector("main")).toHaveAttribute("tabindex", "-1")
  })

  it("keeps a tabindex the content already has", () => {
    pageWith('<main tabindex="0"><h1>Pricing</h1></main>')
    const { render, router } = routerReporting()
    moveFocusAfterNavigation(router)

    render({ fromLocation: {}, pathChanged: true })

    expect(document.querySelector("main")).toHaveAttribute("tabindex", "0")
  })

  it("leaves focus alone on the first load and when only the search or hash changes", () => {
    pageWith('<header><a href="/">Home</a></header><main><h1>Docs</h1></main>')
    const { render, router } = routerReporting()
    moveFocusAfterNavigation(router)
    const link = document.querySelector<HTMLAnchorElement>("a")
    link?.focus()

    render({ pathChanged: true })
    render({ fromLocation: {}, pathChanged: false })

    expect(document.activeElement).toBe(link)
  })

  it("does nothing on a page without content to focus, and stops listening when cleaned up", () => {
    pageWith("<p>Loading</p>")
    const { render, router, unsubscribe } = routerReporting()
    const stop = moveFocusAfterNavigation(router)

    render({ fromLocation: {}, pathChanged: true })
    stop()

    expect(document.activeElement).toBe(document.body)
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})
