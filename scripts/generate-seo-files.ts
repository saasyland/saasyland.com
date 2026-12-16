import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { CLIENT_DIR } from "~/src/platform/build-output"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { SECURITY_TXT_CONTENT } from "~/src/modules/_core/constants/security-txt"
import { NON_PRODUCTION_ROBOTS_TXT, PRODUCTION_ROBOTS_TXT, SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"
import { STATIC_HEADER_RULES } from "~/src/modules/_core/constants/static-headers"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { writeDocsMarkdown } from "~/src/lib/docs-markdown"
import { buildBlogFeeds } from "~/src/lib/feed"
import { datePages } from "~/src/lib/page-dates"
import { readPageHead } from "~/src/lib/page-head"
import { sharedSnippetProblems, snippetLengthProblems, untranslatedSnippetProblems } from "~/src/lib/seo"
import { buildSitemap, listedPages } from "~/src/lib/sitemap"
import { staticHeadersFile } from "~/src/lib/static-headers"

import { listPrerenderedPages } from "~/scripts/prerendered-pages"
import { scriptArguments } from "~/scripts/run-command"
import { siteIconFiles, writeSiteFiles } from "~/scripts/site-icon-files"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const STATIC_HEADERS_FILE = "_headers"

const environmentSchema = zod.enum([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])

const started = performance.now()

const [environmentArgument] = scriptArguments()
const environment = environmentSchema.parse(environmentArgument)

const files = listPrerenderedPages()

const pages = await Promise.all(files.map(async (file) => readPageHead(await readFile(join(CLIENT_DIR, file), "utf8"))))
const listed = listedPages(pages, PRODUCTION_ROBOTS_TXT)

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

const robotsTxt = environment === ENVIRONMENT.PRODUCTION ? PRODUCTION_ROBOTS_TXT : NON_PRODUCTION_ROBOTS_TXT

await Promise.all([
  writeFile(join(CLIENT_DIR, ROUTES.ROBOTS_TXT), robotsTxt),
  writeFile(join(CLIENT_DIR, STATIC_HEADERS_FILE), staticHeadersFile(STATIC_HEADER_RULES)),
])

const xmlFiles = [
  { path: ROUTES.SITEMAPS.PAGES, xml: buildSitemap(datePages({ cwd: process.cwd(), pages: listed })) },
  ...buildBlogFeeds(listed),
]

await Promise.all(xmlFiles.map(({ path, xml }) => writeFile(join(CLIENT_DIR, path), xml)))

const securityTxt = join(CLIENT_DIR, ROUTES.WELL_KNOWN.SECURITY_TXT)

await mkdir(dirname(securityTxt), { recursive: true })
await writeFile(securityTxt, SECURITY_TXT_CONTENT)

await writeDocsMarkdown({ directory: CLIENT_DIR, origin: APP_URL, pages: listed })

const imagePath = (url: string): string => {
  const image = new URL(url)

  if (image.origin !== APP_URL) {
    throw new Error(`Social image ${url} is not on ${APP_URL}.`)
  }

  return image.pathname
}

const render = await createSocialCardRenderer()
const icons = siteIconFiles(render)
const cards = new Map<string, () => Promise<Buffer>>([[SOCIAL_IMAGE.SITE_PATH, render.site]])

for (const page of pages) {
  const path = imagePath(page.image)

  if (path !== SOCIAL_IMAGE.SITE_PATH) {
    if (cards.has(path)) {
      throw new Error(`Two prerendered pages name the social image ${path}.`)
    }

    cards.set(path, () => render.page(page))
  }
}

await writeSiteFiles(CLIENT_DIR, new Map([...icons, ...cards]))

const seconds = ((performance.now() - started) / MILLISECONDS_PER_SECOND).toFixed(1)

console.log(
  `Wrote ${[...xmlFiles.map(({ path }) => path), ROUTES.WELL_KNOWN.SECURITY_TXT, STATIC_HEADERS_FILE].join(", ")} and the ${environment} robots.txt with ${listed.length} of ${pages.length} prerendered pages listed, ${icons.size} icon files with the web app manifest and ${cards.size} social images in ${seconds} s.`,
)
