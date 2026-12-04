import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"
import { buildBlogFeeds } from "~/src/lib/feed"
import { datePages } from "~/src/lib/page-dates"
import { readPageHead } from "~/src/lib/page-head"
import { NON_PRODUCTION_ROBOTS_TXT } from "~/src/lib/robots"
import { SECURITY_TXT_CONTENT } from "~/src/lib/security-txt"
import {
  ORGANIZATION_LOGO,
  PAGES_SITEMAP_PATH,
  SITEMAP_PATH,
  SOCIAL_IMAGE,
  sharedSnippetProblems,
  snippetLengthProblems,
  untranslatedSnippetProblems,
} from "~/src/lib/seo"
import { buildSitemap, buildSitemapIndex, listedPages, newestModified } from "~/src/lib/sitemap"

import { CLIENT_DIR, listPrerenderedPages } from "./prerendered-pages.ts"
import { scriptArguments } from "./run-command.ts"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ROBOTS_TXT = "robots.txt"

const environmentSchema = zod.enum([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])

const started = performance.now()

const [environmentArgument] = scriptArguments()
const environment = environmentSchema.parse(environmentArgument)

const files = listPrerenderedPages()

const pages = await Promise.all(files.map(async (file) => readPageHead(await readFile(join(CLIENT_DIR, file), "utf8"))))
const listed = listedPages(pages, await readFile(join(CLIENT_DIR, ROBOTS_TXT), "utf8"))

const snippets = listed.map(({ canonical, description = "", documentTitle, lang }) => ({
  description,
  label: canonical,
  locale: lang,
  title: documentTitle,
}))
const localized = listed.map(({ canonical, description = "", lang, title }) => ({
  description,
  label: canonical,
  locale: lang,
  page: deLocalizePathname(new URL(canonical).pathname),
  title,
}))
const snippetProblems = [
  ...snippets.flatMap((snippet) => snippetLengthProblems(snippet)),
  ...sharedSnippetProblems(snippets),
  ...untranslatedSnippetProblems(localized),
]

if (snippetProblems.length > 0) {
  throw new Error(
    `Search results would cut, shorten or repeat the title or description of these pages, or show a localized page with the English one:\n${snippetProblems.join("\n")}`,
  )
}

if (environment !== ENVIRONMENT.PRODUCTION) {
  await writeFile(join(CLIENT_DIR, ROBOTS_TXT), NON_PRODUCTION_ROBOTS_TXT)
}

const dated = datePages({ cwd: process.cwd(), pages: listed })
const sitemaps = [
  { location: `${APP_URL}${PAGES_SITEMAP_PATH}`, modified: newestModified(dated) },
  { location: `${APP_URL}${ROUTES.SITEMAPS.COURSES}` },
]

const xmlFiles = [
  { path: SITEMAP_PATH, xml: buildSitemapIndex(sitemaps) },
  { path: PAGES_SITEMAP_PATH, xml: buildSitemap(dated) },
  ...buildBlogFeeds(listed),
]

await Promise.all(xmlFiles.map(({ path, xml }) => writeFile(join(CLIENT_DIR, path), xml)))

const securityTxt = join(CLIENT_DIR, ROUTES.WELL_KNOWN.SECURITY_TXT)

await mkdir(dirname(securityTxt), { recursive: true })
await writeFile(securityTxt, SECURITY_TXT_CONTENT)

const imagePath = (url: string): string => {
  const image = new URL(url)

  if (image.origin !== APP_URL) {
    throw new Error(`Social image ${url} is not on ${APP_URL}.`)
  }

  return image.pathname
}

const render = await createSocialCardRenderer()
const cards = new Map<string, () => Promise<Buffer>>([
  [SOCIAL_IMAGE.SITE_PATH, render.site],
  [ORGANIZATION_LOGO.PATH, render.logo],
])

for (const page of pages) {
  const path = imagePath(page.image)

  if (path !== SOCIAL_IMAGE.SITE_PATH) {
    if (cards.has(path)) {
      throw new Error(`Two prerendered pages name the social image ${path}.`)
    }

    cards.set(path, () => render.page(page))
  }
}

await Promise.all(
  Array.from(cards, async ([path, draw]) => {
    const target = join(CLIENT_DIR, path)

    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, await draw())
  }),
)

const seconds = ((performance.now() - started) / MILLISECONDS_PER_SECOND).toFixed(1)

console.log(
  `Wrote ${[...xmlFiles.map(({ path }) => path), ROUTES.WELL_KNOWN.SECURITY_TXT].join(", ")} and the ${environment} robots.txt with ${listed.length} of ${pages.length} prerendered pages listed, the organisation logo and ${cards.size - 1} social images in ${seconds} s.`,
)
