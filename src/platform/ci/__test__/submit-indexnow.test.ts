import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { submitChangedPages } from "~/src/platform/ci/submit-indexnow"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

import { indexNowKeyLocation } from "~/src/integrations/indexnow/indexnow"
import { INDEXNOW_ENDPOINT, INDEXNOW_KEY } from "~/src/integrations/indexnow/indexnow.constants"

import { DEPLOYED_HOSTS, ENVIRONMENT, HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

const HOST = DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]
const ORIGIN = `https://${HOST}`
const HOME = `${ORIGIN}/`
const DOCS = `${ORIGIN}/docs`
const USAGE = "Usage: bun src/platform/ci/submit-indexnow.ts record|submit <file of the sitemap before the deploy>"
const SITEMAP_FILE = "sitemap-before.json"

const submissionSchema = zod.object({ host: zod.string(), key: zod.string(), keyLocation: zod.string(), urlList: zod.array(zod.string()) })

const SITE: Readonly<Record<string, string>> = {
  [`${ORIGIN}/sitemap-pages.xml`]: `<urlset><url><loc>${HOME}</loc><lastmod>2026-12-10</lastmod></url><url><loc>${DOCS}</loc><lastmod>2026-12-11</lastmod></url></urlset>`,
  [`${ORIGIN}/sitemap.xml`]: `<sitemapindex><sitemap><loc>${ORIGIN}/sitemap-pages.xml</loc></sitemap></sitemapindex>`,
  [indexNowKeyLocation(HOST)]: `${INDEXNOW_KEY}\n`,
}

const useSite = () => {
  const fetcher = vi.fn((url: string, init?: RequestInit) => {
    if (url === INDEXNOW_ENDPOINT && init?.method === HTTP_METHOD.POST) {
      return Promise.resolve(new Response("", { status: HTTP_STATUS.ACCEPTED }))
    }

    const body = SITE[url]

    return Promise.resolve(body === undefined ? new Response("", { status: HTTP_STATUS.NOT_FOUND }) : new Response(body))
  })

  vi.stubGlobal("fetch", fetcher)

  return fetcher
}

const sitemapFile = (pages?: Readonly<Record<string, string>>): string => {
  const file = join(createContentDirectory({}), SITEMAP_FILE)

  if (pages !== undefined) {
    writeFileSync(file, JSON.stringify(pages))
  }

  return file
}

const submittedUrls = (fetcher: ReturnType<typeof useSite>): string[] =>
  fetcher.mock.calls
    .filter(([url]) => url === INDEXNOW_ENDPOINT)
    .flatMap(([, init]) => submissionSchema.parse(JSON.parse(zod.string().parse(init?.body))).urlList)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("submitChangedPages", () => {
  it("records the pages of the production sitemap before the deploy", async () => {
    const output = captureProgramOutput()
    const file = sitemapFile()

    useSite()
    withScriptArguments(["record", file])
    await submitChangedPages()

    expect(JSON.parse(readFileSync(file, "utf8"))).toStrictEqual({ [DOCS]: "2026-12-11", [HOME]: "2026-12-10" })
    expect(output.stdout()).toBe(`Recorded 2 pages of ${ORIGIN}'s sitemap in ${file}.\n`)
  })

  it("submits the pages that changed since the recorded sitemap to IndexNow", async () => {
    const output = captureProgramOutput()
    const fetcher = useSite()

    withScriptArguments(["submit", sitemapFile({ [DOCS]: "2026-12-01", [HOME]: "2026-12-10" })])
    await submitChangedPages()

    expect(submittedUrls(fetcher)).toStrictEqual([DOCS])
    expect(output.stdout()).toBe(`Submitted 1 changed pages of ${HOST} to IndexNow.\n`)
  })

  it("submits every page when no sitemap was recorded", async () => {
    const output = captureProgramOutput()
    const fetcher = useSite()

    withScriptArguments(["submit", sitemapFile()])
    await submitChangedPages()

    expect(submittedUrls(fetcher)).toStrictEqual([HOME, DOCS])
    expect(output.stdout()).toBe(`Submitted 2 changed pages of ${HOST} to IndexNow.\n`)
  })

  it("submits nothing when no page changed", async () => {
    const output = captureProgramOutput()
    const fetcher = useSite()

    withScriptArguments(["submit", sitemapFile({ [DOCS]: "2026-12-11", [HOME]: "2026-12-10" })])
    await submitChangedPages()

    expect(submittedUrls(fetcher)).toStrictEqual([])
    expect(output.stdout()).toBe(`No page of ${ORIGIN} changed.\n`)
  })

  it.each([[["record"]], [["publish", SITEMAP_FILE]]])("refuses the arguments %j with its usage", async (args) => {
    withScriptArguments(args)

    await expect(submitChangedPages()).rejects.toThrow(USAGE)
  })
})
