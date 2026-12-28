import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { leavePage, restorePage, showPage, startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { claimReload, isStaleBuildError, listenForStaleBuilds, whenPageStays } from "~/src/lib/browser/stale-build"

import { ROUTES } from "~/src/routes"

const DESTINATION = ROUTES.BLOG.INDEX

const runBuild = (src: string): void => {
  const script = document.createElement("script")
  script.type = "module"
  script.src = src
  document.head.replaceChildren(script)
}

const failPreload = (error: Error): void => {
  globalThis.dispatchEvent(Object.assign(new Event("vite:preloadError"), { payload: error }))
}

const dispatch = (event: string): void => {
  globalThis.dispatchEvent(new Event(event))
}

const pressPointer = (): void => {
  dispatch("pointerdown")
}

const pressKey = (): void => {
  dispatch("keydown")
}

const STAYS = [
  ["the page comes back from the back-forward cache", restorePage],
  ["the visitor presses a pointer", pressPointer],
  ["the visitor presses a key", pressKey],
] as const

afterEach(() => {
  sessionStorage.clear()
  document.head.replaceChildren()
})

describe("a page of an older build", () => {
  it.each([
    "Failed to fetch dynamically imported module: https://saasyland.com/_build/_site._marketing.blog-BLaFCBnh.js",
    "error loading dynamically imported module: https://saasyland.com/_build/_site._marketing.blog-BLaFCBnh.js",
    "Importing a module script failed.",
  ])("recognises the error a browser raises for a missing chunk: %s", (message) => {
    expect(isStaleBuildError(new TypeError(message))).toBe(true)
  })

  it.each([new Error("private database details"), "Failed to fetch dynamically imported module", undefined])(
    "does not take %s for a missing chunk",
    (failure) => {
      expect(isStaleBuildError(failure)).toBe(false)
    },
  )

  it("recognises a dependency Vite failed to preload while it listens for them", () => {
    const stopListening = listenForStaleBuilds()
    const stylesheet = new Error("Unable to preload CSS for /_build/video-player-CQyycmlF.css")
    failPreload(stylesheet)
    stopListening()
    const afterwards = new Error("Unable to preload CSS for /_build/docs-B1yvD2kQ.css")
    failPreload(afterwards)

    expect(isStaleBuildError(stylesheet)).toBe(true)
    expect(isStaleBuildError(afterwards)).toBe(false)
  })

  it("runs at once while the visitor stays on the page", () => {
    startPageLeaving()
    const run = vi.fn<() => void>()

    whenPageStays(run)

    expect(run).toHaveBeenCalledOnce()
  })

  it.each(STAYS)("waits while the visitor leaves the page and runs once %s", (_stay, stay) => {
    startPageLeaving()
    const run = vi.fn<() => void>()
    leavePage()

    whenPageStays(run)

    expect(run).not.toHaveBeenCalled()

    stay()
    stay()

    expect(run).toHaveBeenCalledOnce()

    whenPageStays(run)

    expect(run).toHaveBeenCalledTimes(2)
  })

  it("waits for a visitor who began to leave before the page's code listened for anything", () => {
    startPageLeaving()
    leavePage()
    const stopListening = listenForStaleBuilds()
    const run = vi.fn<() => void>()

    whenPageStays(run)

    expect(run).not.toHaveBeenCalled()

    pressPointer()

    expect(run).toHaveBeenCalledOnce()

    stopListening()
  })

  it("keeps waiting when the page finishes loading after the visitor started to leave it", () => {
    startPageLeaving()
    const run = vi.fn<() => void>()
    leavePage()
    showPage()

    whenPageStays(run)
    showPage()

    expect(run).not.toHaveBeenCalled()

    pressPointer()

    expect(run).toHaveBeenCalledOnce()
  })

  it("runs nothing once its wait is cancelled", () => {
    startPageLeaving()
    const run = vi.fn<() => void>()
    leavePage()

    whenPageStays(run)()
    restorePage()

    expect(run).not.toHaveBeenCalled()
  })

  it("claims one reload for each destination in each build", () => {
    runBuild("/_build/index-Cb2at9Gp.js")

    expect(claimReload(DESTINATION)).toBe(true)
    expect(claimReload(DESTINATION)).toBe(false)
    expect(claimReload(ROUTES.DOCS.INDEX)).toBe(true)

    runBuild("/_build/index-Cynr7XPe.js")

    expect(claimReload(DESTINATION)).toBe(true)
    expect(claimReload(DESTINATION)).toBe(false)
  })

  it("claims one reload for each destination when the page names no entry script", () => {
    expect(claimReload(DESTINATION)).toBe(true)
    expect(claimReload(DESTINATION)).toBe(false)
  })

  it("claims no reload when the browser refuses the session storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError")
    })

    expect(claimReload(DESTINATION)).toBe(false)
  })
})
