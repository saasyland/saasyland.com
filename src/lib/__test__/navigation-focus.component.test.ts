import { afterEach, expect, it } from "vite-plus/test"

import { moveFocusAfterNavigation } from "~/src/lib/navigation-focus"

type Resolved = Readonly<{ fromLocation?: unknown; pathChanged: boolean }>

const routerReporting = () => {
  const listeners: ((event: Resolved) => void)[] = []
  let unsubscribed = false
  const router = {
    subscribe: (_type: "onResolved", listener: (event: Resolved) => void) => {
      listeners.push(listener)

      return () => {
        unsubscribed = true
      }
    },
  }

  return {
    isUnsubscribed: () => unsubscribed,

    resolve: (event: Resolved) => {
      for (const listener of listeners) {
        listener(event)
      }
    },

    router,
  }
}

const pageWith = (markup: string): void => {
  document.body.innerHTML = markup
}

afterEach(() => {
  document.body.replaceChildren()
})

it("moves focus from the link that was pressed to the new page's content once the path has changed", () => {
  pageWith('<header><a href="/">Home</a></header><main><h1>Features</h1></main>')
  const { resolve, router } = routerReporting()
  moveFocusAfterNavigation(router)
  document.querySelector<HTMLAnchorElement>("a")?.focus()

  resolve({ fromLocation: {}, pathChanged: true })

  expect(document.activeElement).toBe(document.querySelector("main"))
  expect(document.querySelector("main")).toHaveAttribute("tabindex", "-1")
})

it("keeps a tabindex the content already has", () => {
  pageWith('<main tabindex="0"><h1>Pricing</h1></main>')
  const { resolve, router } = routerReporting()
  moveFocusAfterNavigation(router)

  resolve({ fromLocation: {}, pathChanged: true })

  expect(document.querySelector("main")).toHaveAttribute("tabindex", "0")
})

it("leaves focus alone on the first load and when only the search or hash changes", () => {
  pageWith('<header><a href="/">Home</a></header><main><h1>Docs</h1></main>')
  const { resolve, router } = routerReporting()
  moveFocusAfterNavigation(router)
  const link = document.querySelector<HTMLAnchorElement>("a")
  link?.focus()

  resolve({ pathChanged: true })
  resolve({ fromLocation: {}, pathChanged: false })

  expect(document.activeElement).toBe(link)
})

it("does nothing on a page without content to focus, and stops listening when cleaned up", () => {
  pageWith("<p>Loading</p>")
  const { isUnsubscribed, resolve, router } = routerReporting()
  const stop = moveFocusAfterNavigation(router)

  resolve({ fromLocation: {}, pathChanged: true })
  stop()

  expect(document.activeElement).toBe(document.body)
  expect(isUnsubscribed()).toBe(true)
})
