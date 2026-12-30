import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { leavePage, startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { missingFileRecoveryScript, recoverMissingFiles } from "~/src/lib/browser/missing-file-recovery"
import { scriptCall } from "~/src/lib/encoding/script-json"
import { present } from "~/src/lib/testing/lib/present"

const absolute = (path: string): string => new URL(path, document.baseURI).href

const ENTRY = absolute(`${STATIC_FILES.PATH_PREFIX.BUILD}index-D6V8qOfL.js`)

const STYLESHEET = absolute(`${STATIC_FILES.PATH_PREFIX.BUILD}globals-DSompoBv.css`)

const PAGE_STYLESHEET = { "data-precedence": "default" }

const LOADED_SHEET = { cssRules: { length: 1 } }

const EMPTY_SHEET = { cssRules: { length: 0 } }

const { retries, retryDelay } = STATIC_FILES.MISSING_FILE_RECOVERY

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

const reload = vi.fn<() => void>()

const listeners: Parameters<typeof globalThis.addEventListener>[] = []

const served = (): Response => new Response("file")

const missing = (): Response => new Response("", { status: HTTP.STATUS.NOT_FOUND })

const entryScript = (src = ENTRY): HTMLScriptElement => {
  const script = document.createElement("script")
  script.type = "module"
  script.setAttribute("src", new URL(src).origin === location.origin ? new URL(src).pathname : src)
  document.body.replaceChildren(...document.body.children, script)

  return script
}

const setSheet = ({ link, sheet }: { readonly link: HTMLLinkElement; readonly sheet: object | null }): void => {
  Object.defineProperty(link, "sheet", { configurable: true, value: sheet })
}

const stylesheet = ({
  attributes = PAGE_STYLESHEET,
  href = STYLESHEET,
}: {
  readonly attributes?: Readonly<Record<string, string>>
  readonly href?: string
} = {}): HTMLLinkElement => {
  const link = document.createElement("link")
  link.rel = "stylesheet"
  link.setAttribute("href", new URL(href).pathname)
  for (const [name, value] of Object.entries(attributes)) {
    link.setAttribute(name, value)
  }

  setSheet({ link, sheet: LOADED_SHEET })
  document.head.replaceChildren(...document.head.children, link)

  return link
}

const startRecovery = (): void => {
  startPageLeaving()
  const listen = vi.spyOn(globalThis, "addEventListener")
  recoverMissingFiles(STATIC_FILES.MISSING_FILE_RECOVERY)
  listeners.push(...listen.mock.calls)
  listen.mockRestore()
}

const failToLoad = (element: Element): void => {
  element.dispatchEvent(new Event("error"))
}

const settle = async (): Promise<void> => {
  await vi.advanceTimersByTimeAsync(0)
}

const { origin } = location

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal("fetch", fetchMock)
  vi.stubGlobal("location", { origin, reload })
})

afterEach(() => {
  for (const listener of listeners.splice(0)) {
    globalThis.removeEventListener(...listener)
  }

  fetchMock.mockReset()
  reload.mockReset()
  sessionStorage.clear()
  document.head.replaceChildren()
  document.body.replaceChildren()
})

describe("a file that failed to load", () => {
  it.each([
    ["the entry script", entryScript, ENTRY],
    ["a stylesheet the page adds later", stylesheet, STYLESHEET],
  ] as const)(
    "fetches %s again past the browser's cache when it fails to load, and reloads the page once it is served",
    async (_, add, url) => {
      fetchMock.mockResolvedValue(served())
      startRecovery()

      failToLoad(add())
      await settle()

      expect(fetchMock).toHaveBeenCalledExactlyOnceWith(url, { cache: "reload" })
      expect(reload).toHaveBeenCalledOnce()
    },
  )

  it.each([
    ["no sheet, as the standard has it", null],
    ["an empty sheet, as Chromium and WebKit give a stylesheet that failed", EMPTY_SHEET],
  ])("recovers the page's stylesheet that failed before the script ran and has %s", async (_, sheet) => {
    fetchMock.mockResolvedValue(served())
    setSheet({ link: stylesheet(), sheet })

    startRecovery()
    await settle()

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(STYLESHEET, { cache: "reload" })
    expect(reload).toHaveBeenCalledOnce()
  })

  it("leaves a stylesheet alone that loaded before the script ran", async () => {
    stylesheet()

    startRecovery()
    await settle()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(sessionStorage).toHaveLength(0)
  })

  it("recovers a stylesheet once when the script finds it failed and its error arrives afterwards, as in Chromium and WebKit", async () => {
    fetchMock.mockResolvedValue(served())
    const link = stylesheet()
    setSheet({ link, sheet: EMPTY_SHEET })
    startRecovery()

    failToLoad(link)
    await settle()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(reload).toHaveBeenCalledOnce()
  })

  it("reloads once for a page whose stylesheet and entry script both failed, after both were fetched again", async () => {
    const stylesheetResponse = Promise.withResolvers<Response>()
    const entryResponse = Promise.withResolvers<Response>()
    fetchMock.mockReturnValueOnce(stylesheetResponse.promise).mockReturnValueOnce(entryResponse.promise)
    setSheet({ link: stylesheet(), sheet: EMPTY_SHEET })
    startRecovery()

    failToLoad(entryScript())
    stylesheetResponse.resolve(served())
    await settle()

    expect(reload).not.toHaveBeenCalled()

    entryResponse.resolve(served())
    await settle()

    expect(fetchMock.mock.calls.map(([url]) => url)).toStrictEqual([STYLESHEET, ENTRY])
    expect(reload).toHaveBeenCalledOnce()
  })
})

describe("a file that stays missing", () => {
  it("keeps asking for a file that a deploy has not brought to this location yet, and reloads when it arrives", async () => {
    fetchMock.mockResolvedValueOnce(missing()).mockResolvedValueOnce(missing()).mockResolvedValue(served())
    startRecovery()

    failToLoad(entryScript())
    await settle()

    expect(fetchMock).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(retryDelay - 1)

    expect(fetchMock).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(1)
    await vi.advanceTimersByTimeAsync(retryDelay)

    expect(fetchMock.mock.calls).toStrictEqual(Array.from({ length: retries }, () => [ENTRY, { cache: "reload" }]))
    expect(reload).toHaveBeenCalledOnce()
  })

  it(`gives up on a file that is still missing after ${retries} more requests, and leaves the page as it is`, async () => {
    fetchMock.mockResolvedValue(missing())
    startRecovery()

    failToLoad(entryScript())
    await vi.advanceTimersByTimeAsync(retryDelay * (retries + 1))

    expect(fetchMock).toHaveBeenCalledTimes(retries + 1)
    expect(reload).not.toHaveBeenCalled()
  })

  it("leaves the page as it is when the request fails, as it does offline", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"))
    startRecovery()

    failToLoad(entryScript())
    await vi.advanceTimersByTimeAsync(retryDelay * (retries + 1))

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(reload).not.toHaveBeenCalled()
  })

  it("reloads for the file that came back even when another one stays missing", async () => {
    const answers = new Map([
      [ENTRY, served],
      [STYLESHEET, missing],
    ])
    fetchMock.mockImplementation((url) => Promise.resolve(present(answers.get(url))()))
    setSheet({ link: stylesheet(), sheet: EMPTY_SHEET })
    startRecovery()

    failToLoad(entryScript())
    await settle()

    expect(reload).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(retryDelay * retries)

    expect(reload).toHaveBeenCalledOnce()
  })
})

describe("a visitor who leaves the page", () => {
  it("ignores a file that fails once the visitor has begun to leave the page, as Safari cancels the files a page is still loading", async () => {
    fetchMock.mockResolvedValue(served())
    startRecovery()

    leavePage()
    failToLoad(entryScript())
    failToLoad(stylesheet())
    await settle()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(sessionStorage).toHaveLength(0)
    expect(reload).not.toHaveBeenCalled()
  })

  it("does not load the page again for a visitor who began to leave it while the file was fetched again", async () => {
    const answer = Promise.withResolvers<Response>()
    fetchMock.mockReturnValue(answer.promise)
    startRecovery()

    failToLoad(entryScript())
    leavePage()
    answer.resolve(served())
    await settle()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(reload).not.toHaveBeenCalled()
  })

  it("recovers a file that fails after a visitor who began to leave the page stayed on it", async () => {
    fetchMock.mockResolvedValue(served())
    startRecovery()

    leavePage()
    globalThis.dispatchEvent(new Event("keydown"))
    failToLoad(entryScript())
    await settle()

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(ENTRY, { cache: "reload" })
    expect(reload).toHaveBeenCalledOnce()
  })
})

describe("a file recovered once in a tab", () => {
  it("recovers a file once in a tab, so a file that stays broken after the reload cannot reload the page again", async () => {
    fetchMock.mockResolvedValue(served())
    startRecovery()

    failToLoad(entryScript())
    await settle()
    failToLoad(entryScript())
    await settle()

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(reload).toHaveBeenCalledOnce()
  })

  it("recovers another file in the same tab", async () => {
    const later = absolute(`${STATIC_FILES.PATH_PREFIX.BUILD}index-Cb2at9Gp.js`)
    fetchMock.mockResolvedValueOnce(served()).mockResolvedValueOnce(served())
    startRecovery()

    failToLoad(entryScript())
    await settle()
    failToLoad(entryScript(later))
    await settle()

    expect(fetchMock.mock.calls.map(([url]) => url)).toStrictEqual([ENTRY, later])
    expect(reload).toHaveBeenCalledTimes(2)
  })
})

describe("a failure the script leaves alone", () => {
  it.each([
    ["a script of another site", () => entryScript("https://example.com/_build/index.js")],
    ["a script outside the build's files", () => entryScript(absolute("/media/index.js"))],
    ["a stylesheet a lazy chunk added, which the stale build handling reloads for", () => stylesheet({ attributes: {} })],
    ["a hint to preload the entry script", () => stylesheet({ attributes: { ...PAGE_STYLESHEET, rel: "modulepreload" }, href: ENTRY })],
    [
      "an image",
      () => {
        const image = document.createElement("img")
        image.setAttribute("src", `${STATIC_FILES.PATH_PREFIX.BUILD}app-tour-640-BIL_QZG_.webp`)
        document.body.replaceChildren(...document.body.children, image)

        return image
      },
    ],
  ])("ignores %s that fails to load", async (_, add) => {
    startRecovery()

    failToLoad(add())
    await settle()

    expect(fetchMock).not.toHaveBeenCalled()
    expect(sessionStorage).toHaveLength(0)
  })

  it("ignores an error that no element raised, such as a script that throws", async () => {
    startRecovery()

    globalThis.dispatchEvent(new ErrorEvent("error", { message: "Uncaught TypeError" }))
    await settle()

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("does nothing in a browser that refuses session storage, where it could not tell a second failure from the first", async () => {
    const refusal = new DOMException("The operation is insecure.", "SecurityError")
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw refusal
    })
    const reported = vi.fn<(event: ErrorEvent) => void>((event) => {
      event.preventDefault()
    })
    globalThis.addEventListener("error", reported, { once: true })
    startRecovery()

    failToLoad(entryScript())
    await settle()

    expect(reported).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ error: refusal }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })
})

describe(missingFileRecoveryScript, () => {
  it("is written into the page as a call of the function with its settings, which name only the build's files", () => {
    const script = missingFileRecoveryScript()
    const { scripts, stylesheets } = STATIC_FILES.MISSING_FILE_RECOVERY

    expect(script).toBe(scriptCall({ options: STATIC_FILES.MISSING_FILE_RECOVERY, run: recoverMissingFiles }))
    expect(scripts).toContain(`^="${STATIC_FILES.PATH_PREFIX.BUILD}"]`)
    expect(stylesheets).toContain(`^="${STATIC_FILES.PATH_PREFIX.BUILD}"]`)
    expect(script).not.toMatch(/<\/script|__vite|import\(/u)
  })
})
