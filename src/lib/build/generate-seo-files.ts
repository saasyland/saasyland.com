import { getWorkerAssetsDir } from "@cloudflare/build-output-utils"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import process from "node:process"
import type * as zod from "zod"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { ROBOTS_TXT } from "~/src/modules/_core/constants/robots-txt"
import { SEO } from "~/src/modules/_core/constants/seo"
import { STATIC_HEADERS } from "~/src/modules/_core/constants/static-headers"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Seo } from "~/src/modules/_core/types/seo"
import { buildZodSchemas } from "~/src/modules/_core/zod/build"

import { listPrerenderedPages } from "~/src/lib/build/build-output"
import { writeDocsMarkdown } from "~/src/lib/build/docs-markdown"
import { datePages } from "~/src/lib/build/page-dates"
import { readPageHead } from "~/src/lib/build/page-head"
import { securityTxt } from "~/src/lib/build/security-txt"
import { siteIconFiles, writeSiteFiles } from "~/src/lib/build/site-files"
import { staticHeadersFile } from "~/src/lib/build/static-headers"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"
import { buildBlogFeeds } from "~/src/lib/seo/feed"
import { sharedSnippetProblems, snippetLengthProblems, untranslatedSnippetProblems } from "~/src/lib/seo/seo"
import { buildSitemap, listedPages } from "~/src/lib/seo/sitemap"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const STATIC_HEADERS_FILE = "_headers"

const imagePath = (url: string): string => {
  const image = new URL(url)

  if (image.origin === APP_URL) {
    return image.pathname
  }

  throw new Error(`Social image ${url} is not on ${APP_URL}.`)
}

const readPages = (client: string): Promise<Seo["builtHead"][]> =>
  Promise.all(listPrerenderedPages(client).map(async (file) => readPageHead(await readFile(join(client, file), "utf8"))))

const verifySnippets = (listed: readonly Seo["builtHead"][]): void => {
  const snippets = listed.map(({ canonical, description, documentTitle, lang }) => ({
    description,
    label: canonical,
    locale: lang,
    title: documentTitle,
  }))
  const localized = listed.map(({ canonical, description, lang, title }) => ({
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

  const [problem] = snippetProblems

  if (problem) {
    throw new Error(
      `Search results would cut, shorten or repeat the title or description of these pages, or show a localized page with the English one:\n${snippetProblems.join("\n")}`,
    )
  }
}

const writeTextFiles = async ({
  client,
  environment,
  listed,
  root,
}: {
  readonly client: string
  readonly environment: zod.infer<typeof buildZodSchemas.environment>
  readonly listed: readonly Seo["builtHead"][]
  readonly root: string
}): Promise<string[]> => {
  const robotsTxt = environment === ENVIRONMENT.NAME.PRODUCTION ? ROBOTS_TXT.PRODUCTION : ROBOTS_TXT.NON_PRODUCTION

  await Promise.all([
    writeFile(join(client, ROUTES.ROBOTS_TXT), robotsTxt),
    writeFile(join(client, STATIC_HEADERS_FILE), staticHeadersFile(STATIC_HEADERS)),
    writeDocsMarkdown({ directory: client, origin: APP_URL, pages: listed }),
  ])

  const datedPages = await datePages({ cwd: root, pages: listed })
  const xmlFiles = [{ path: ROUTES.SITEMAPS.PAGES, xml: buildSitemap(datedPages) }, ...buildBlogFeeds(listed)]

  await Promise.all(xmlFiles.map(({ path, xml }) => writeFile(join(client, path), xml)))

  const securityTxtFile = join(client, ROUTES.WELL_KNOWN.SECURITY_TXT)

  await mkdir(dirname(securityTxtFile), { recursive: true })
  await writeFile(securityTxtFile, securityTxt())

  return xmlFiles.map(({ path }) => path)
}

const writeSocialImages = async ({
  client,
  pages,
}: {
  readonly client: string
  readonly pages: readonly Seo["builtHead"][]
}): Promise<{ cards: number; icons: number }> => {
  const render = await createSocialCardRenderer()
  const icons = siteIconFiles(render)
  const cards = new Map<string, () => Promise<Buffer>>([[SEO.SOCIAL_IMAGE.SITE_PATH, render.site]])

  const pageCards = pages
    .map(({ image, lang, section = "", title }) => ({ card: { lang, section, title }, path: imagePath(image) }))
    .filter(({ path }) => path !== SEO.SOCIAL_IMAGE.SITE_PATH)

  for (const { card, path } of pageCards) {
    if (cards.has(path)) {
      throw new Error(`Two prerendered pages name the social image ${path}.`)
    }

    cards.set(path, () => render.page(card))
  }

  await writeSiteFiles({ directory: client, files: new Map([...icons, ...cards]) })

  return { cards: cards.size, icons: icons.size }
}

export const generateSeoFiles = async (root = process.cwd()): Promise<void> => {
  const started = performance.now()
  const client = relative(process.cwd(), getWorkerAssetsDir(root))
  const [environmentArgument] = scriptArguments()
  const environment = buildZodSchemas.environment.parse(environmentArgument)
  const pages = await readPages(client)
  const listed = listedPages({ pages, robotsTxt: ROBOTS_TXT.PRODUCTION })

  verifySnippets(listed)

  const [xmlPaths, images] = await Promise.all([
    writeTextFiles({ client, environment, listed, root }),
    writeSocialImages({ client, pages }),
  ])
  const seconds = ((performance.now() - started) / TIME.MILLISECONDS_PER_SECOND).toFixed(1)

  console.log(
    `Wrote ${[...xmlPaths, ROUTES.WELL_KNOWN.SECURITY_TXT, STATIC_HEADERS_FILE].join(", ")} and the ${environment} robots.txt with ${listed.length} of ${pages.length} prerendered pages listed, ${images.icons} icon files with the web app manifest and ${images.cards} social images in ${seconds} s.`,
  )
}

await runProgramAsync({ main: generateSeoFiles, meta: import.meta })
