import { describe, expect, it, vi } from "vite-plus/test"

import { isStaleBuildError } from "~/src/lib/browser/stale-build"

import "~/src/client"

const hydratedContainers = vi.hoisted((): (Document | Element)[] => [])

vi.mock(import("react-dom/client"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,

    hydrateRoot: (container) => {
      hydratedContainers.push(container)

      return actual.createRoot(new DocumentFragment())
    },
  }
})

describe("the client entry", () => {
  it("hydrates the whole document once", () => {
    expect(hydratedContainers).toStrictEqual([document])
  })

  it("restores one press for a press that Safari reports as a move", () => {
    const pressed = vi.fn<() => void>()
    document.body.addEventListener("pointerdown", pressed)
    document.body.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, buttons: 1, pointerType: "mouse" }))

    expect(pressed).toHaveBeenCalledOnce()
  })

  it("remembers the files Vite fails to preload from the moment the page's code runs", () => {
    const failed = new Error("Unable to preload CSS for http://127.0.0.1:3000/_build/video-player-CQyycmlF.css")
    globalThis.dispatchEvent(Object.assign(new Event("vite:preloadError"), { payload: failed }))

    expect(isStaleBuildError(failed)).toBe(true)
  })
})
