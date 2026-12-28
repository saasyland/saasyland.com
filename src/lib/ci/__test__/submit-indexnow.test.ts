import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { INDEXNOW } from "~/src/integrations/indexnow/indexnow.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { submitChangedPages } from "~/src/lib/ci/submit-indexnow"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

import { APP_DOMAIN } from "~/src/presentation/branding"

const HOST = APP_DOMAIN
const ORIGIN = `https://${HOST}`
const HOME = `${ORIGIN}/`
const DOCS = `${ORIGIN}/docs`
const SITEMAP_FILE = "sitemap-before.json"

const SITE: Readonly<Record<string, string>> = {
  [`${ORIGIN}/${INDEXNOW.KEY_FILE}`]: `${INDEXNOW.KEY}\n`,
  [`${ORIGIN}/sitemap-pages.xml`]: `<urlset><url><loc>${HOME}</loc><lastmod>2026-12-10</lastmod></url><url><loc>${DOCS}</loc><lastmod>2026-12-11</lastmod></url></urlset>`,
  [`${ORIGIN}/sitemap.xml`]: `<sitemapindex><sitemap><loc>${ORIGIN}/sitemap-pages.xml</loc></sitemap></sitemapindex>`,
}

const useSite = () => {
  const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url, init) => {
    if (url === INDEXNOW.ENDPOINT && init?.method === HTTP.METHOD.POST) {
      return Promise.resolve(new Response("", { status: HTTP.STATUS.ACCEPTED }))
    }

    return Promise.resolve(url in SITE ? new Response(SITE[url]) : new Response("", { status: HTTP.STATUS.NOT_FOUND }))
  })

  vi.stubGlobal("fetch", fetcher)

  return fetcher
}

const sitemapFile = (pages?: Readonly<Record<string, string>>): string => {
  const file = join(createContentDirectory({}), SITEMAP_FILE)

  if (pages) {
    writeFileSync(file, JSON.stringify(pages))
  }

  return file
}

const submittedUrls = (fetcher: ReturnType<typeof useSite>): string[] =>
  fetcher.mock.calls
    .filter(([url]) => url === INDEXNOW.ENDPOINT)
    .flatMap(([, init]) => testingZodSchemas.indexNowSubmission.parse(JSON.parse(testingZodSchemas.text.parse(init?.body))).urlList)

describe(submitChangedPages, () => {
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
    expect(output.stdout()).toBe(`Submitted 0 changed pages of ${HOST} to IndexNow.\n`)
  })

  it.each([[["record"]], [["publish", SITEMAP_FILE]]])("refuses the arguments %j", async (args) => {
    withScriptArguments(args)

    await expect(submitChangedPages()).rejects.toThrow(zod.ZodError)
  })
})
