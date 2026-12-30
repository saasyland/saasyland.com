import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, readFileSync, readdirSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import type * as zod from "zod"

import { listChangelogPages } from "~/src/integrations/fumadocs/fumadocs.changelog"
import { changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { DOCS_PAGES_CHUNK } from "~/src/integrations/fumadocs/fumadocs.indexes.vite"
import { openSearchIndex, searchIndex } from "~/src/integrations/fumadocs/fumadocs.search-index"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { buildZodSchemas } from "~/src/modules/_core/zod/build"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { ROUTES } from "~/src/routes"

interface BuiltSite {
  readonly assets: string
  readonly client: string
  readonly root: string
}

interface LocalizedSite extends BuiltSite {
  readonly locale: I18n["locale"]
}

interface ContentRoute {
  readonly directory: string
  readonly route: string
}

const DOCS: ContentRoute = { directory: FUMADOCS.DOCS.DIRECTORY, route: ROUTES.DOCS.INDEX }
const BLOG: ContentRoute = { directory: FUMADOCS.BLOG.DIRECTORY, route: ROUTES.BLOG.INDEX }
const CONTENT_PAGE = /^(?<slug>.*?)(?:(?:^|\/)index)?\.(?<locale>[a-zA-Z-]+)\.mdx$/u
const SEARCH_INDEX = /^search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$/u

const frontmatterOf = <TValue>({ file, schema }: { readonly file: string; readonly schema: zod.ZodType<TValue> }): TValue =>
  schema.parse(frontmatter(readFileSync(file, "utf8")).data)

const pageOf = ({ file, route }: { readonly file: string; readonly route: string }): { locale: I18n["locale"]; pathname: string } => {
  const { locale, slug } = buildZodSchemas.contentPage.parse(CONTENT_PAGE.exec(file)?.groups)

  return { locale, pathname: [route, slug].filter(Boolean).join("/") }
}

const missingPages = ({ client, pathnames }: { readonly client: string; readonly pathnames: readonly string[] }): string[] =>
  pathnames.filter((pathname) => !existsSync(join(client, pathname, "index.html")))

const publishedPathnames = ({ root, route: { directory, route } }: { readonly root: string; readonly route: ContentRoute }): string[] =>
  globSync("**/*.mdx", { cwd: join(root, directory) })
    .filter((file) => frontmatterOf({ file: join(root, directory, file), schema: buildZodSchemas.publication }).published)
    .map((file) => localizePathname(pageOf({ file, route })))

const verifyPublishedPages = ({ client, root }: BuiltSite): void => {
  const missing = missingPages({ client, pathnames: [DOCS, BLOG].flatMap((route) => publishedPathnames({ root, route })) })
  const [pathname] = missing

  if (pathname) {
    throw new Error(`Content page was not prerendered, and the deployed Worker cannot render it: ${missing.join(", ")}`)
  }
}

const recordedDocsPages = async ({ assets, locale, root }: LocalizedSite): Promise<string[]> => {
  const chunks = readdirSync(assets).filter((name) => DOCS_PAGES_CHUNK.exec(name)?.groups?.["locale"] === locale)
  const [chunk] = buildZodSchemas
    .oneFile(`Expected one docs page records chunk for ${locale} in ${relative(root, assets)}, found ${chunks.length}`)
    .parse(chunks)
  const records = buildZodSchemas.docsPages.parse(await import(pathToFileURL(resolve(assets, chunk)).href))

  return Object.values(records.default).map(({ pathname }) => pathname)
}

const verifyLinkedPages = async (site: BuiltSite): Promise<void> => {
  const changelogs = await listChangelogPages({ cwd: site.root, locales: I18N.SUPPORTED_LOCALES })
  const pathnames = await Promise.all(
    [...changelogs].map(async ([locale, { pages }]) => {
      const docsPages = await recordedDocsPages({ ...site, locale })
      const changelogPages = [...pages.keys()].map((page) => changelogPagePath(page))

      return [...docsPages, ...changelogPages].map((pathname) => localizePathname({ locale, pathname }))
    }),
  )
  const missing = missingPages({ client: site.client, pathnames: pathnames.flat() })
  const [pathname] = missing

  if (pathname) {
    throw new Error(
      `Docs pages were not prerendered, and the deployed Worker, which holds no docs page records, would answer them with 404: ${missing.join(", ")}`,
    )
  }
}

const searchedPages = async ({ assets, locale, root }: LocalizedSite): Promise<string[]> => {
  const files = readdirSync(assets).filter((name) => SEARCH_INDEX.exec(name)?.groups?.["locale"] === locale)
  const [file] = buildZodSchemas
    .oneFile(`Expected one search index for ${locale} in ${relative(root, assets)}, found ${files.length}`)
    .parse(files)
  const exported = readFileSync(join(assets, file), "utf8")
  const index = openSearchIndex(exported)
  const results = await searchIndex({ index, limit: Number.MAX_SAFE_INTEGER, query: "" })

  return results.filter(({ type }) => type === FUMADOCS.SEARCH.PAGE_RESULT).map(({ content, url }) => `${url} ${content}`)
}

const verifySearchIndex = async (site: LocalizedSite): Promise<void> => {
  const { locale, root } = site
  const { directory, route } = DOCS
  const searched = await searchedPages(site)
  const written = globSync(`**/*.${locale}.mdx`, { cwd: join(root, directory) }).map(
    (file) =>
      `${pageOf({ file, route }).pathname} ${frontmatterOf({ file: join(root, directory, file), schema: buildZodSchemas.title }).title}`,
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
