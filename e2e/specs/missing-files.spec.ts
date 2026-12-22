import type { APIRequestContext, Page, Request, Route } from "@playwright/test"
import { readdir } from "node:fs/promises"
import * as zod from "zod"

import { ENTRY_SCRIPT, MISSING_FILE_NAME } from "~/src/platform/deployment"
import { MISSING_FILE_RECOVERY } from "~/src/platform/missing-file-recovery"
import { BUILD_FILES_PATH_PREFIX, FONTS_PATH_PREFIX, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/platform/static-files"

import { CACHE_CONTROL, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const IMMUTABLE = "public, max-age=31536000, immutable"

const FONTS = `public${FONTS_PATH_PREFIX}`

const ENTRY_CODE = new RegExp(`${BUILD_FILES_PATH_PREFIX}index-[\\w-]+\\.js$`, "u")

const PAGE_STYLES = new RegExp(`${BUILD_FILES_PATH_PREFIX}globals-[\\w-]+\\.css$`, "u")

const PAGE_STYLESHEET = 'link[rel="stylesheet"][data-precedence]'

const RECOVERY_REQUEST = "fetch"

const PAST_THE_CACHE = "reload"

const FETCH_RECORDER = "__e2eRecordFetch"

const RECOVERY_TIMEOUT_MS = (MISSING_FILE_RECOVERY.retries + 2) * MISSING_FILE_RECOVERY.retryDelay

const entryScriptOf = async (request: APIRequestContext): Promise<string> => {
  const home = await request.get(ROUTES.HOME)

  return zod.string().parse(ENTRY_SCRIPT.reference.exec(await home.text())?.groups?.["path"])
}

const recordDocuments = (page: Page): Request[] => {
  const documents: Request[] = []
  page.on("request", (request) => {
    if (request.isNavigationRequest()) {
      documents.push(request)
    }
  })

  return documents
}

interface FileRequest {
  readonly kind: string
  readonly served: boolean
}

interface PageFetch {
  readonly cache: string
  readonly url: string
}

const reportFetches = (recorder: string): void => {
  const nativeFetch = globalThis.fetch
  globalThis.fetch = async (...request: Parameters<typeof fetch>) => {
    const { cache, url } = new Request(...request)

    const record: unknown = Reflect.get(globalThis, recorder)
    if (typeof record === "function") {
      await Reflect.apply(record, globalThis, [url, cache])
    }

    return nativeFetch(...request)
  }
}

const recordFetches = async (page: Page): Promise<PageFetch[]> => {
  const fetches: PageFetch[] = []
  await page.exposeFunction(FETCH_RECORDER, (url: string, cache: string) => {
    fetches.push({ cache, url })
  })
  await page.addInitScript(reportFetches, FETCH_RECORDER)

  return fetches
}

const cachesOf = ({ fetches, file }: { readonly fetches: readonly PageFetch[]; readonly file: RegExp }): string[] =>
  fetches.filter(({ url }) => file.test(url)).map(({ cache }) => cache)

const holdAsMissing = async ({
  file,
  forGood,
  page,
}: {
  readonly file: RegExp
  readonly forGood: boolean
  readonly page: Page
}): Promise<FileRequest[]> => {
  const requests: FileRequest[] = []
  let held = true
  await page.route(file, async (route) => {
    const request = route.request()
    const kind = request.resourceType()
    held &&= forGood || kind !== RECOVERY_REQUEST
    requests.push({ kind, served: !held })
    if (held) {
      await route.fulfill({ headers: { "cache-control": IMMUTABLE }, status: HTTP_STATUS.NOT_FOUND })

      return
    }

    await route.fallback()
  })

  return requests
}

const holdUntilReleased = async ({
  file,
  page,
}: {
  readonly file: RegExp
  readonly page: Page
}): Promise<{ readonly held: Route[]; readonly release: () => void }> => {
  const held: Route[] = []
  let holding = true
  await page.route(file, async (route) => {
    if (holding) {
      held.push(route)

      return
    }

    await route.fallback()
  })

  return {
    held,

    release: () => {
      holding = false
    },
  }
}

const recoveriesOf = (requests: readonly FileRequest[]): FileRequest[] => requests.filter(({ kind }) => kind === RECOVERY_REQUEST)

const expectRecovered = ({ kind, requests }: { readonly kind: string; readonly requests: readonly FileRequest[] }): void => {
  const [firstAttempt] = requests
  const [finalAttempt] = requests.toReversed()
  expect(firstAttempt).toMatchObject({ kind, served: false })
  expect(recoveriesOf(requests)).toStrictEqual([{ kind: RECOVERY_REQUEST, served: true }])
  expect(finalAttempt).toMatchObject({ kind, served: true })
}

const MOST_LOADS_FOR_TWO_FILES = 3

const openHome = async (page: Page): Promise<void> => {
  await page.goto(ROUTES.HOME, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
}

const expectWorkingPage = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("banner"))
}

test.describe("a file under a path whose files browsers keep for a year", () => {
  test("is served with that year when the build has it", async ({ request }) => {
    const [font] = await readdir(FONTS)
    const files = [await entryScriptOf(request), `${FONTS_PATH_PREFIX}${zod.string().parse(font)}`]

    for (const file of files) {
      const response = await request.get(file)

      expect(response.status(), file).toBe(HTTP_STATUS.OK)
      expect(response.headers()["cache-control"], file).toBe(IMMUTABLE)
    }
  })

  for (const prefix of IMMUTABLE_FILE_PATH_PREFIXES) {
    test(`answers 404 that no browser or cache may keep when ${prefix}${MISSING_FILE_NAME} is missing`, async ({ request }) => {
      const response = await request.get(`${prefix}${MISSING_FILE_NAME}`)

      expect(response.status()).toBe(HTTP_STATUS.NOT_FOUND)
      expect(response.headers()["cache-control"]).toBe(CACHE_CONTROL.NO_STORE)
      expect(await response.text()).toBe("")
    })
  }
})

test.describe("a prerendered page", () => {
  test("is served at its address and nowhere else, so every copy of it carries the Worker's headers", async ({ request }) => {
    const page = await request.get(ROUTES.DOCS.INDEX)
    const withSlash = await request.get(`${ROUTES.DOCS.INDEX}/`, { maxRedirects: 0 })
    const byFileName = await request.get(`${ROUTES.DOCS.INDEX}/index.html`, { maxRedirects: 0 })
    const homeByFileName = await request.get("/index.html", { maxRedirects: 0 })

    expect(page.status()).toBe(HTTP_STATUS.OK)
    expect(page.headers()["content-security-policy"]).toContain("'nonce-")
    expect([withSlash.status(), new URL(withSlash.headers()["location"] ?? "", withSlash.url()).pathname]).toStrictEqual([
      HTTP_STATUS.PERMANENT_REDIRECT,
      ROUTES.DOCS.INDEX,
    ])
    expect([byFileName.status(), homeByFileName.status()]).toStrictEqual([HTTP_STATUS.NOT_FOUND, HTTP_STATUS.NOT_FOUND])
  })
})

test.describe("a browser that holds a file of the page as missing, as one that asked for it while a deploy was spreading", () => {
  test("fetches the entry script again past its cache, loads the page once more and runs it", async ({ appPage, page }) => {
    const documents = recordDocuments(page)
    const fetches = await recordFetches(page)
    const entryRequests = await holdAsMissing({ file: ENTRY_CODE, forGood: false, page })

    await openHome(page)

    await expect.poll(() => documents.length, { timeout: RECOVERY_TIMEOUT_MS }).toBe(2)
    await expectWorkingPage({ appPage, page })
    expectRecovered({ kind: "script", requests: entryRequests })
    expect(cachesOf({ fetches, file: ENTRY_CODE })).toStrictEqual([PAST_THE_CACHE])
    expect(documents).toHaveLength(2)
  })

  test("fetches the page's stylesheet again past its cache, loads the page once more and styles it", async ({ appPage, page }) => {
    const documents = recordDocuments(page)
    const fetches = await recordFetches(page)
    const styleRequests = await holdAsMissing({ file: PAGE_STYLES, forGood: false, page })

    await openHome(page)

    await expect.poll(() => documents.length, { timeout: RECOVERY_TIMEOUT_MS }).toBe(2)
    await expectWorkingPage({ appPage, page })
    const styled = await page
      .locator(PAGE_STYLESHEET)
      .evaluateAll((links) => links.map((link) => link instanceof HTMLLinkElement && (link.sheet?.cssRules.length ?? 0) > 0))
    expect(styled).toContain(true)
    expect(styled).not.toContain(false)
    expectRecovered({ kind: "stylesheet", requests: styleRequests })
    expect(cachesOf({ fetches, file: PAGE_STYLES })).toStrictEqual([PAST_THE_CACHE])
    expect(documents).toHaveLength(2)
  })

  test("recovers both files when the stylesheet and the entry script are missing, loading the page at most once more for each", async ({
    appPage,
    page,
  }) => {
    const documents = recordDocuments(page)
    const styleRequests = await holdAsMissing({ file: PAGE_STYLES, forGood: false, page })
    const entryRequests = await holdAsMissing({ file: ENTRY_CODE, forGood: false, page })

    await openHome(page)

    await expect
      .poll(
        () => {
          const [latestEntryRequest] = entryRequests.toReversed()

          return latestEntryRequest
        },
        { timeout: RECOVERY_TIMEOUT_MS },
      )
      .toMatchObject({ kind: "script", served: true })
    await expectWorkingPage({ appPage, page })
    expectRecovered({ kind: "stylesheet", requests: styleRequests })
    expectRecovered({ kind: "script", requests: entryRequests })
    expect(documents.length).toBeLessThanOrEqual(MOST_LOADS_FOR_TWO_FILES)
  })

  test("leaves the page as it is, without loading it again, when the entry script stays missing", async ({ page }) => {
    const documents = recordDocuments(page)
    const entryRequests = await holdAsMissing({ file: ENTRY_CODE, forGood: true, page })

    await openHome(page)

    await expect.poll(() => recoveriesOf(entryRequests).length, { timeout: RECOVERY_TIMEOUT_MS }).toBe(MISSING_FILE_RECOVERY.retries + 1)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(documents).toHaveLength(1)
  })
})

test.describe("a visitor who leaves a page whose entry script is still loading", () => {
  test("goes where they asked, and the page they left neither fetches the script again nor loads again", async ({ appPage, page }) => {
    const documents = recordDocuments(page)
    const fetches = await recordFetches(page)
    const entry = await holdUntilReleased({ file: ENTRY_CODE, page })
    await openHome(page)
    await expect.poll(() => entry.held.length).toBeGreaterThan(0)

    const [first, ...others] = entry.held
    if (!first) {
      throw new Error("The page asked for no entry script")
    }

    await appPage.leaveWhileLoading({
      destination: ROUTES.PRIVACY,
      loading: first,

      whileLeaving: async () => {
        entry.release()
        await Promise.all(others.map((route) => route.abort()))
      },
    })

    await expect(page).toHaveURL(ROUTES.PRIVACY)
    await expectWorkingPage({ appPage, page })
    expect(cachesOf({ fetches, file: ENTRY_CODE })).toStrictEqual([])
    expect(documents.map((request) => new URL(request.url()).pathname)).toStrictEqual([ROUTES.HOME, ROUTES.PRIVACY])
  })
})
