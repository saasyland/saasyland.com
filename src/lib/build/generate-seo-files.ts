import { getWorkerAssetsDir } from "@cloudflare/build-output-utils"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join, relative } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { createSocialCardRenderer } from "~/src/integrations/takumi/takumi.render"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { SECURITY_TXT_CONTENT } from "~/src/modules/_core/constants/security-txt"
import { NON_PRODUCTION_ROBOTS_TXT, PRODUCTION_ROBOTS_TXT, SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"
import { STATIC_HEADER_RULES } from "~/src/modules/_core/constants/static-headers"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { listPrerenderedPages } from "~/src/lib/build/build-output"
import { writeDocsMarkdown } from "~/src/lib/build/docs-markdown"
import { datePages } from "~/src/lib/build/page-dates"
import { type PageHead, readPageHead } from "~/src/lib/build/page-head"
import { siteIconFiles, writeSiteFiles } from "~/src/lib/build/site-files"
import { staticHeadersFile } from "~/src/lib/build/static-headers"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"
import { buildBlogFeeds } from "~/src/lib/seo/feed"
import { sharedSnippetProblems, snippetLengthProblems, untranslatedSnippetProblems } from "~/src/lib/seo/seo"
import { buildSitemap, listedPages } from "~/src/lib/seo/sitemap"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const STATIC_HEADERS_FILE = "_headers"

const environmentSchema = zod.enum([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])

const imagePath = (url: string): string => {
  const image = new URL(url)

  if (image.origin === APP_URL) {
    return image.pathname
  }

  throw new Error(`Social image ${url} is not on ${APP_URL}.`)
}

const readPages = (client: string): Promise<PageHead[]> =>
  Promise.all(listPrerenderedPages(client).map(async (file) => readPageHead(await readFile(join(client, file), "utf8"))))

const verifySnippets = (listed: readonly PageHead[]): void => {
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

  const problems = snippetProblems.join("\n")

  if (problems !== "") {
    throw new Error(
      `Search results would cut, shorten or repeat the title or description of these pages, or show a localized page with the English one:\n${problems}`,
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
  readonly environment: zod.infer<typeof environmentSchema>
  readonly listed: readonly PageHead[]
  readonly root: string
}): Promise<string[]> => {
  const robotsTxt = environment === ENVIRONMENT.PRODUCTION ? PRODUCTION_ROBOTS_TXT : NON_PRODUCTION_ROBOTS_TXT

  await Promise.all([
    writeFile(join(client, ROUTES.ROBOTS_TXT), robotsTxt),
    writeFile(join(client, STATIC_HEADERS_FILE), staticHeadersFile(STATIC_HEADER_RULES)),
    writeDocsMarkdown({ directory: client, origin: APP_URL, pages: listed }),
  ])

  const datedPages = await datePages({ cwd: root, pages: listed })
  const xmlFiles = [{ path: ROUTES.SITEMAPS.PAGES, xml: buildSitemap(datedPages) }, ...buildBlogFeeds(listed)]

  await Promise.all(xmlFiles.map(({ path, xml }) => writeFile(join(client, path), xml)))

  const securityTxt = join(client, ROUTES.WELL_KNOWN.SECURITY_TXT)

  await mkdir(dirname(securityTxt), { recursive: true })
  await writeFile(securityTxt, SECURITY_TXT_CONTENT)

  return xmlFiles.map(({ path }) => path)
}

const writeSocialImages = async ({
  client,
  pages,
}: {
  readonly client: string
  readonly pages: readonly PageHead[]
}): Promise<{ cards: number; icons: number }> => {
  const render = await createSocialCardRenderer()
  const icons = siteIconFiles(render)
  const cards = new Map<string, () => Promise<Buffer>>([[SOCIAL_IMAGE.SITE_PATH, render.site]])

  const pageCards = pages
    .map(({ image, lang, section = "", title }) => ({ card: { lang, section, title }, path: imagePath(image) }))
    .filter(({ path }) => path !== SOCIAL_IMAGE.SITE_PATH)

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
  const environment = environmentSchema.parse(environmentArgument)
  const pages = await readPages(client)
  const listed = listedPages({ pages, robotsTxt: PRODUCTION_ROBOTS_TXT })

  verifySnippets(listed)

  const [xmlPaths, images] = await Promise.all([
    writeTextFiles({ client, environment, listed, root }),
    writeSocialImages({ client, pages }),
  ])
  const seconds = ((performance.now() - started) / MILLISECONDS_PER_SECOND).toFixed(1)

  console.log(
    `Wrote ${[...xmlPaths, ROUTES.WELL_KNOWN.SECURITY_TXT, STATIC_HEADERS_FILE].join(", ")} and the ${environment} robots.txt with ${listed.length} of ${pages.length} prerendered pages listed, ${images.icons} icon files with the web app manifest and ${images.cards} social images in ${seconds} s.`,
  )
}

await runProgramAsync({ main: generateSeoFiles, meta: import.meta })
