import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

import { subscribeToWebStorage, withWebStorage } from "~/src/lib/browser/web-storage"

const KEY = "web-storage-test"

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("withWebStorage", () => {
  it("hands the chosen storage area to the callback and answers with its result", () => {
    const area = { getItem: vi.fn<() => string>(() => "stored") }
    vi.stubGlobal(WEB_STORAGE.SESSION, area)

    expect(withWebStorage({ read: (storage) => storage.getItem(KEY), storage: WEB_STORAGE.SESSION, unavailable: "unavailable" })).toBe(
      "stored",
    )
    expect(area.getItem).toHaveBeenCalledWith(KEY)
  })

  it("answers with the fallback when the browser refuses the storage", () => {
    vi.stubGlobal(WEB_STORAGE.LOCAL, {
      setItem: () => {
        throw new DOMException("Blocked", "SecurityError")
      },
    })

    expect(
      withWebStorage({
        read: (storage) => {
          storage.setItem(KEY, "value")

          return true
        },

        storage: WEB_STORAGE.LOCAL,
        unavailable: false,
      }),
    ).toBe(false)
  })
})

describe("subscribeToWebStorage", () => {
  it("calls back on each storage event until it is unsubscribed", () => {
    const target = new EventTarget()
    vi.stubGlobal("addEventListener", target.addEventListener.bind(target))
    vi.stubGlobal("removeEventListener", target.removeEventListener.bind(target))
    const onChange = vi.fn<() => void>()

    const unsubscribe = subscribeToWebStorage(onChange)
    target.dispatchEvent(new Event("storage"))
    unsubscribe()
    target.dispatchEvent(new Event("storage"))

    expect(onChange).toHaveBeenCalledOnce()
  })
})
