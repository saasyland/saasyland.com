import { describe, expect, it } from "vite-plus/test"

import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"

import { leavePage, restorePage, showPage, startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { isPageLeaving, pageLeavingScript, trackPageLeaving } from "~/src/lib/browser/page-leaving"
import { scriptCall } from "~/src/lib/encoding/script-json"

const pressPointer = (): void => {
  globalThis.dispatchEvent(new Event("pointerdown"))
}

const pressKey = (): void => {
  globalThis.dispatchEvent(new Event("keydown"))
}

describe("a visitor who leaves the page", () => {
  it("knows from the page's beforeunload that the visitor is leaving it", () => {
    startPageLeaving()

    expect(isPageLeaving()).toBe(false)

    leavePage()

    expect(isPageLeaving()).toBe(true)
  })

  it.each([
    ["the page comes back from the back-forward cache", restorePage],
    ["the visitor presses a pointer", pressPointer],
    ["the visitor presses a key", pressKey],
  ])("knows the visitor stayed when %s", (_, stay) => {
    startPageLeaving()
    leavePage()

    stay()

    expect(isPageLeaving()).toBe(false)
  })

  it("still knows the visitor is leaving when the page shows itself after beforeunload without the back-forward cache, as Safari can", () => {
    startPageLeaving()
    leavePage()

    showPage()

    expect(isPageLeaving()).toBe(true)
  })

  it("sees a press that a control keeps from bubbling, because it listens before the page's own code", () => {
    startPageLeaving()
    const button = document.createElement("button")
    button.addEventListener("pointerdown", (event) => {
      event.stopPropagation()
    })
    document.body.replaceChildren(button)
    leavePage()

    button.dispatchEvent(new Event("pointerdown", { bubbles: true }))

    expect(isPageLeaving()).toBe(false)

    document.body.replaceChildren()
  })

  it("is written into the page as a call of the function with its settings", () => {
    expect(pageLeavingScript()).toBe(scriptCall({ options: PAGE_TRANSITIONS.LEAVING, run: trackPageLeaving }))
  })
})
