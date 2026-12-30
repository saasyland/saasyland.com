import assert from "node:assert/strict"
import { globSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { BUILD } from "~/src/modules/_core/constants/build"
import { HTTP } from "~/src/modules/_core/constants/http"

import { blogAuthorPath } from "~/src/lib/blog/blog-archive"
import { readPageHead } from "~/src/lib/build/page-head"

import { BLOG_POST } from "~/e2e/data/content"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { nodesOf, structuredDataNodes } from "~/e2e/fixtures/structured-data"
import { expect, test } from "~/e2e/fixtures/test"
import pagesAuthors from "~/messages/en-US/pages.authors.json" with { type: "json" }
import pagesBlog from "~/messages/en-US/pages.blog.json" with { type: "json" }
import plPagesBlog from "~/messages/pl-PL/pages.blog.json" with { type: "json" }
import { APP_URL } from "~/src/presentation/branding"

const AUTHOR = BLOG.AUTHOR.PIOTR_BOROWIECKI
const { name, profiles } = BLOG.AUTHORS[AUTHOR]
const AUTHOR_PAGE = blogAuthorPath(AUTHOR)
const MARKUP = /<[^<>]*>/gu
const EMPLOYER = /\bIBM\b/u

const graphNodes = (html: string) => nodesOf({ nodes: structuredDataNodes(html), schema: e2eZodSchemas.record })

test("follows the byline at the end of a post to the author page, which lists the post", async ({ page }) => {
  await page.goto(BLOG_POST)
  const title = await page.getByRole("heading", { level: 1 }).textContent()
  assert.ok(title)

  await page.getByRole("link", { exact: true, name }).click()

  await expect(page).toHaveURL(AUTHOR_PAGE)
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
  await expect(page.getByText(pagesBlog.authors[AUTHOR].bio)).toBeVisible()
  await expect(page.getByRole("link", { exact: true, name: title })).toHaveAttribute("href", BLOG_POST)
  await expect(page.getByText(pagesAuthors.disclaimer)).toBeVisible()
  for (const { network, url } of profiles) {
    await expect(page.getByRole("link", { name: pagesBlog.author.profiles[network].replace("{name}", name) })).toHaveAttribute("href", url)
  }
})

test("keeps the language from a Polish post to the Polish author page", async ({ page }) => {
  await page.goto(`/pl-PL${BLOG_POST}`)

  await page.getByRole("link", { exact: true, name }).click()

  await expect(page).toHaveURL(`/pl-PL${AUTHOR_PAGE}`)
  await expect(page.getByText(plPagesBlog.authors[AUTHOR].role)).toBeVisible()
})

test("prerenders the author page in every language with its canonical address and alternates", async ({ request }) => {
  const response = await request.get(`/ja-JP${AUTHOR_PAGE}`)
  const head = readPageHead(await response.text())

  expect(response.status()).toBe(HTTP.STATUS.OK)
  expect(head.canonical).toBe(`${APP_URL}/ja-JP${AUTHOR_PAGE}`)
  expect(head.alternates.map(({ hreflang }) => hreflang)).toStrictEqual(expect.arrayContaining([...I18N.SUPPORTED_LOCALES]))
})

test("describes the author of a post as a Person that the author page describes as its ProfilePage", async ({ request }) => {
  const [post, profile] = await Promise.all([request.get(BLOG_POST), request.get(AUTHOR_PAGE)])
  const postNodes = graphNodes(await post.text())
  const profileNodes = graphNodes(await profile.text())
  const person = postNodes.find((node) => node["@type"] === "Person")

  expect(person).toMatchObject({
    "@id": `${APP_URL}${AUTHOR_PAGE}#person`,
    jobTitle: pagesBlog.authors[AUTHOR].role,
    name,
    sameAs: profiles.map(({ url }) => url),
    url: `${APP_URL}${AUTHOR_PAGE}`,
  })
  expect(postNodes.find((node) => node["@type"] === "BlogPosting")?.["author"]).toStrictEqual({
    "@id": person?.["@id"],
    "@type": "Person",
    name,
    url: `${APP_URL}${AUTHOR_PAGE}`,
  })
  expect(profileNodes.find((node) => node["@type"] === "ProfilePage")?.["mainEntity"]).toStrictEqual({ "@id": person?.["@id"] })
  expect(profileNodes.find((node) => node["@type"] === "Person")).toStrictEqual(person)
})

test("names no employer of the author on any rendered page or in any message", () => {
  const pages = globSync("**/*.html", { cwd: BUILD.CLIENT_DIRECTORY }).map((file) => [
    file,
    readFileSync(join(BUILD.CLIENT_DIRECTORY, file), "utf8").replaceAll(MARKUP, " "),
  ])
  const messages = globSync("messages/**/*.json").map((file) => [file, readFileSync(file, "utf8")])

  expect(pages.length).toBeGreaterThan(0)
  expect([...pages, ...messages].filter(([, text]) => EMPLOYER.test(text ?? "")).map(([file]) => file)).toStrictEqual([])
})
