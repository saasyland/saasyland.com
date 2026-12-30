import { CHOICE, CHOICE_GROUP, NONE } from "@saasyland/stack"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { cliGeneratedAnswers } from "~/src/lib/cli/cli"
import { readJson } from "~/src/lib/programs/read-json"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LLMS_TXT = readFileSync("public/llms.txt", "utf8")
const SITE_LINKS = [...LLMS_TXT.matchAll(/\]\((?<url>https:\/\/[^)]+)\)/gu)].map(
  ({ groups }) => new URL(repositoryZodSchemas.markdownLink.parse(groups).url),
)
const ENGLISH_POST = ".en-US.mdx"
const NO_BREAK_SPACE = / /gu
const GENERATED_CHOICES = [
  CHOICE.API,
  CHOICE.AUTH,
  CHOICE.BILLING,
  CHOICE.DATABASE,
  CHOICE.EMAIL,
  CHOICE.FRAMEWORK,
  CHOICE.ORM,
  CHOICE_GROUP.EXTRAS,
]

const stackNames = readJson({ path: "messages/en-US/stack.json", schema: repositoryZodSchemas.stackNames })

const docsSections = readJson({ path: "content/docs/meta.en-US.json", schema: repositoryZodSchemas.docsMeta }).pages.filter(
  (page) => page !== "index",
)

const posts = globSync(`content/blog/*${ENGLISH_POST}`).map((path) => ({
  data: fumadocsZodSchemas.blog.parse(frontmatter(readFileSync(path, "utf8")).data),
  slug: basename(path, ENGLISH_POST),
}))

const comparisons = posts.filter(({ data }) => data.published && data.tags.includes(BLOG.TAG.COMPARISON))

const linkedPaths = SITE_LINKS.filter(({ origin }) => origin === APP_URL).map(({ pathname }) => pathname)

const firstLink = (section: string): number => linkedPaths.findIndex((pathname) => pathname.startsWith(`${ROUTES.DOCS.INDEX}/${section}`))

const isPage = (pathname: string): boolean => {
  if (pathname.startsWith(`${ROUTES.BLOG.INDEX}/`)) {
    return posts.some(({ data, slug }) => data.published && pathname === `${ROUTES.BLOG.INDEX}/${slug}`)
  }

  if (pathname.startsWith(ROUTES.DOCS.INDEX)) {
    const path = pathname.slice(ROUTES.DOCS.INDEX.length)

    return existsSync(`content/docs${path}${ENGLISH_POST}`) || existsSync(`content/docs${path}/index${ENGLISH_POST}`)
  }

  return true
}

const optionName = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): string =>
  (stackNames[choiceId]?.options?.[optionId] ?? optionId).replaceAll(NO_BREAK_SPACE, " ")

describe("llms.txt", () => {
  it("links only pages the site serves", () => {
    expect(SITE_LINKS.filter(({ origin }) => origin !== APP_URL)).toStrictEqual([])
    expect(linkedPaths.filter((pathname) => !isPage(pathname))).toStrictEqual([])
  })

  it("links every section of the docs", () => {
    expect(docsSections.filter((section) => firstLink(section) < 0)).toStrictEqual([])
  })

  it("lists the docs sections in the order of the docs menu", () => {
    expect(docsSections.toSorted((left, right) => firstLink(left) - firstLink(right))).toStrictEqual(docsSections)
  })

  it("links every published comparison post", () => {
    expect(comparisons.length).toBeGreaterThan(0)
    expect(comparisons.filter(({ slug }) => !linkedPaths.includes(`${ROUTES.BLOG.INDEX}/${slug}`)).map(({ slug }) => slug)).toStrictEqual(
      [],
    )
  })

  it("names every option the CLI generates today, billing included", () => {
    const missing = GENERATED_CHOICES.flatMap((choiceId) =>
      cliGeneratedAnswers(choiceId)
        .filter(([, optionId]) => optionId !== NONE)
        .map(([, optionId]) => optionName({ choiceId, optionId }))
        .filter((name) => !LLMS_TXT.toLowerCase().includes(name.toLowerCase())),
    )

    expect(cliGeneratedAnswers(CHOICE.BILLING).length).toBeGreaterThan(1)
    expect(missing).toStrictEqual([])
  })
})
