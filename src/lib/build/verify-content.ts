import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import * as zod from "zod"

import { listChangelogPages } from "~/src/integrations/fumadocs/fumadocs.changelog"
import { changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { BLOG_DIRECTORY, DOCS_DIRECTORY, SEARCH_PAGE_RESULT } from "~/src/integrations/fumadocs/fumadocs.constants"
import { DOCS_PAGES_CHUNK } from "~/src/integrations/fumadocs/fumadocs.indexes.vite"
import { openSearchIndex, searchIndex } from "~/src/integrations/fumadocs/fumadocs.search-index"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { ROUTES } from "~/src/routes"

interface BuiltSite {
  readonly assets: string
  readonly client: string
  readonly root: string
}

interface LocalizedSite extends BuiltSite {
  readonly locale: SupportedLocale
}

interface ContentRoute {
  readonly directory: string
  readonly route: string
}

const DOCS: ContentRoute = { directory: DOCS_DIRECTORY, route: ROUTES.DOCS.INDEX }
const BLOG: ContentRoute = { directory: BLOG_DIRECTORY, route: ROUTES.BLOG.INDEX }
const CONTENT_PAGE = /^(?<slug>.*?)(?:(?:^|\/)index)?\.(?<locale>[a-zA-Z-]+)\.mdx$/u
const SEARCH_INDEX = /^search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$/u

const contentPageSchema = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })
const docsPageSchema = zod.object({ pathname: zod.string() })
const docsPagesSchema = zod.object({ default: zod.record(zod.string(), docsPageSchema) })
const publicationSchema = zod.object({ published: zod.boolean().default(true) })
const titleSchema = zod.object({ title: zod.string() })

const frontmatterOf = (file: string): unknown => frontmatter(readFileSync(file, "utf8")).data

const pageOf = ({ file, route }: { readonly file: string; readonly route: string }): { locale: SupportedLocale; pathname: string } => {
  const { locale, slug } = contentPageSchema.parse(CONTENT_PAGE.exec(file)?.groups)

  return { locale, pathname: [route, slug].filter(Boolean).join("/") }
}

const missingPages = ({ client, pathnames }: { readonly client: string; readonly pathnames: readonly string[] }): string =>
  pathnames.filter((pathname) => !existsSync(join(client, pathname, "index.html"))).join(", ")

const publishedPathnames = ({ root, route: { directory, route } }: { readonly root: string; readonly route: ContentRoute }): string[] =>
  globSync("**/*.mdx", { cwd: join(root, directory) })
    .filter((file) => publicationSchema.parse(frontmatterOf(join(root, directory, file))).published)
    .map((file) => localizePathname(pageOf({ file, route })))

const verifyPublishedPages = ({ client, root }: BuiltSite): void => {
  const missing = missingPages({ client, pathnames: [DOCS, BLOG].flatMap((route) => publishedPathnames({ root, route })) })

  if (missing !== "") {
    throw new Error(`Content page was not prerendered, and the deployed Worker cannot render it: ${missing}`)
  }
}

const recordedDocsPages = async ({ assets, locale, root }: LocalizedSite): Promise<string[]> => {
  const chunks = readdirSync(assets).filter((name) => DOCS_PAGES_CHUNK.exec(name)?.groups?.["locale"] === locale)
  const [chunk] = zod
    .tuple([zod.string()], {
      error: () => `Expected one docs page records chunk for ${locale} in ${relative(root, assets)}, found ${chunks.length}`,
    })
    .parse(chunks)
  const { default: pages } = docsPagesSchema.parse(await import(pathToFileURL(resolve(assets, chunk)).href))

  return Object.values(pages).map(({ pathname }) => pathname)
}

const linkedPathnames = async (site: LocalizedSite): Promise<string[]> => {
  const { locale, root } = site
  const [docsPages, changelog] = await Promise.all([recordedDocsPages(site), listChangelogPages({ cwd: root, locale })])
  const changelogPages = [...changelog.pages.keys()].map((page) => changelogPagePath(page))

  return [...docsPages, ...changelogPages].map((pathname) => localizePathname({ locale, pathname }))
}

const verifyLinkedPages = async (site: BuiltSite): Promise<void> => {
  const pathnames = await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => linkedPathnames({ ...site, locale })))
  const missing = missingPages({ client: site.client, pathnames: pathnames.flat() })

  if (missing !== "") {
    throw new Error(
      `Docs pages were not prerendered, and the deployed Worker, which holds no docs page records, would answer them with 404: ${missing}`,
    )
  }
}

const searchedPages = async ({ assets, locale, root }: LocalizedSite): Promise<string[]> => {
  const files = readdirSync(assets).filter((name) => SEARCH_INDEX.exec(name)?.groups?.["locale"] === locale)
  const [file] = zod
    .tuple([zod.string()], {
      error: () => `Expected one search index for ${locale} in ${relative(root, assets)}, found ${files.length}`,
    })
    .parse(files)
  const exported: unknown = JSON.parse(readFileSync(join(assets, file), "utf8"))
  const results = await searchIndex({ index: openSearchIndex(exported), limit: Number.MAX_SAFE_INTEGER, query: "" })

  return results.filter(({ type }) => type === SEARCH_PAGE_RESULT).map(({ content, url }) => `${url} ${content}`)
}

const verifySearchIndex = async (site: LocalizedSite): Promise<void> => {
  const { locale, root } = site
  const { directory, route } = DOCS
  const searched = await searchedPages(site)
  const written = globSync(`**/*.${locale}.mdx`, { cwd: join(root, directory) }).map(
    (file) => `${pageOf({ file, route }).pathname} ${titleSchema.parse(frontmatterOf(join(root, directory, file))).title}`,
  )

  if (searched.toSorted(codeUnitOrder).join("\n") === written.toSorted(codeUnitOrder).join("\n")) {
    return
  }

  throw new Error(
    `The ${locale} search index does not hold exactly the ${written.length} pages of ${directory} under their ${locale} titles`,
  )
}

export const verifyContent = async (site: BuiltSite): Promise<void> => {
  verifyPublishedPages(site)
  await verifyLinkedPages(site)
  await Promise.all(I18N.SUPPORTED_LOCALES.map((locale) => verifySearchIndex({ ...site, locale })))
}
