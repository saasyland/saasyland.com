import { getBreadcrumbItems } from "fumadocs-core/breadcrumb"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { getTableOfContents } from "fumadocs-core/content/toc"
import { remarkSteps } from "fumadocs-core/mdx-plugins/remark-steps"
import { structure } from "fumadocs-core/mdx-plugins/remark-structure"
import type { Folder, Root } from "fumadocs-core/page-tree"
import { createSearchAPI } from "fumadocs-core/search/server"
import { type StaticSource, loader } from "fumadocs-core/source"
import { metaSchema } from "fumadocs-core/source/schema"
import { globSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import remarkMdx from "remark-mdx"
import * as zod from "zod"

import { listChangelogEntries } from "~/src/integrations/fumadocs/fumadocs.changelog"
import { i18n } from "~/src/integrations/fumadocs/fumadocs.i18n"
import { docsIcon } from "~/src/integrations/fumadocs/fumadocs.icons"
import { blogSchema, docsSchema } from "~/src/integrations/fumadocs/fumadocs.schema"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { type PageLocation, pageDates } from "~/src/lib/page-dates"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { ROUTES } from "~/src/routes"

export const DOCS_DIRECTORY = "content/docs"
export const BLOG_DIRECTORY = "content/blog"

const DOCS_FILES = "**/*.{json,mdx}"
const BLOG_FILES = "*.mdx"
const META_FILE = ".json"
const SLUG_SEPARATOR = "/"
const WORDS_PER_MINUTE = 220
const PARENT_BREADCRUMB_INDEX = -1
const MDX_PLUGINS = [remarkMdx]
const DOCS_MDX_PLUGINS = [remarkMdx, remarkSteps]

const sectionSchema = zod.string().optional()
const breadcrumbsSchema = zod.array(zod.object({ name: zod.string(), url: zod.string() }))
const isoDateSchema = zod.union([zod.string(), zod.date().transform((date) => date.toISOString())])
const tocSchema = zod.array(zod.object({ depth: zod.number(), title: zod.string(), url: zod.string() }))

interface ContentFile {
  readonly path: string
  readonly source: string
}

interface Content {
  readonly content: string
}

type MetaFileData = zod.infer<typeof metaSchema>

interface DocsPageData extends Content, zod.infer<typeof docsSchema> {}

interface BlogPageData extends Content, zod.infer<typeof blogSchema> {}

const readContent = ({
  directory,
  pattern,
  root,
}: {
  readonly directory: string
  readonly pattern: string
  readonly root: string
}): Promise<ContentFile[]> =>
  Promise.all(
    globSync(pattern, { cwd: join(root, directory) })
      .toSorted(codeUnitOrder)
      .map(async (path) => ({ path, source: await readFile(join(root, directory, path), "utf8") })),
  )

const toDocsFile = ({ path, source }: ContentFile): StaticSource<{ metaData: MetaFileData; pageData: DocsPageData }>["files"][number] => {
  if (path.endsWith(META_FILE)) {
    return { data: metaSchema.parse(JSON.parse(source)), path, type: "meta" }
  }

  const { content, data } = frontmatter(source)

  return { data: { ...docsSchema.parse(data), content }, path, type: "page" }
}

const toBlogFile = ({ path, source }: ContentFile): StaticSource<{ metaData: MetaFileData; pageData: BlogPageData }>["files"][number] => {
  const { content, data } = frontmatter(source)

  return { data: { ...blogSchema.parse(data), content }, path, type: "page" }
}

const createDocsSource = async (root: string) => {
  const files = await readContent({ directory: DOCS_DIRECTORY, pattern: DOCS_FILES, root })

  return loader({ baseUrl: ROUTES.DOCS.INDEX, i18n, icon: docsIcon, source: { files: files.map((file) => toDocsFile(file)) } })
}

const createBlogSource = async (root: string) => {
  const files = await readContent({ directory: BLOG_DIRECTORY, pattern: BLOG_FILES, root })

  return loader({ baseUrl: ROUTES.BLOG.INDEX, i18n, source: { files: files.map((file) => toBlogFile(file)) } })
}

type DocsSource = Awaited<ReturnType<typeof createDocsSource>>

export const readingTimeMinutes = ({ content, locale }: { readonly content: string; readonly locale: SupportedLocale }): number => {
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" })
  const words = structure(content, MDX_PLUGINS)
    .contents.flatMap((record) => Array.from(segmenter.segment(record.content), ({ isWordLike }) => isWordLike))
    .filter((isWordLike) => isWordLike === true)

  return Math.max(1, Math.round(words.length / WORDS_PER_MINUTE))
}

export const tableOfContents = async (content: string) => tocSchema.parse(await getTableOfContents(content, MDX_PLUGINS))

const docsBreadcrumbs = ({ title, tree, url }: { readonly title: string; readonly tree: Root; readonly url: string }) => {
  const trail = breadcrumbsSchema.parse(
    [{ name: tree.name, url: ROUTES.DOCS.INDEX }, ...getBreadcrumbItems(url, tree), { name: title, url }].filter(
      ({ url: pathname = "" }) => pathname.length > 0,
    ),
  )

  return trail
    .filter((item, index) => trail.findIndex((first) => first.url === item.url) === index)
    .map(({ name, url: pathname }) => ({ name, pathname }))
}

type PageModified = (page: PageLocation) => { readonly modified?: string }

const UNDATED: PageModified = () => ({})

const docsLocation = ({ locale, pathname }: { readonly locale: SupportedLocale; readonly pathname: string }): PageLocation => ({
  label: localizePathname({ locale, pathname }),
  locale,
  pathname,
})

const docsLocations = (source: DocsSource): PageLocation[] =>
  I18N.SUPPORTED_LOCALES.flatMap((locale) => source.getPages(locale).map((page) => docsLocation({ locale, pathname: page.url })))

const datedDocs = ({ root, source }: { readonly root: string; readonly source: DocsSource }): PageModified => {
  const dateOf = pageDates({ cwd: root, pages: docsLocations(source) })

  return (page) => ({ modified: dateOf(page) })
}

const buildDocsIndex = async ({
  locale,
  modifiedOf,
  source,
}: {
  readonly locale: SupportedLocale
  readonly modifiedOf: PageModified
  readonly source: DocsSource
}) => {
  const tree = source.getPageTree(locale)

  return {
    pages: Object.fromEntries(
      source.getPages(locale).map((page) => [
        page.slugs.join(SLUG_SEPARATOR),
        {
          breadcrumbs: docsBreadcrumbs({ title: page.data.title, tree, url: page.url }),
          description: page.data.description ?? "",
          locale,
          metaDescription: page.data.metaDescription,
          metaTitle: page.data.metaTitle,
          ...modifiedOf(docsLocation({ locale, pathname: page.url })),
          path: page.path,
          pathname: page.url,
          section: sectionSchema.parse(getBreadcrumbItems(page.url, tree).at(PARENT_BREADCRUMB_INDEX)?.name),
          title: page.data.title,
        },
      ]),
    ),
    tree: await source.serializePageTree(tree),
  }
}

export type DocsIndex = Awaited<ReturnType<typeof buildDocsIndex>>

export type DocsPages = DocsIndex["pages"]

export type DocsPage = DocsPages[string]

export type DocsNavigation = Pick<DocsIndex, "tree">

interface BlogIndexOptions {
  readonly coverSrcSet: (image?: string) => Promise<string>
  readonly locale: SupportedLocale
  readonly source: Awaited<ReturnType<typeof createBlogSource>>
}

const buildBlogIndex = ({ coverSrcSet, locale, source }: BlogIndexOptions) =>
  Promise.all(
    source
      .getPages(locale)
      .filter((page) => page.data.published)
      .toSorted((first, second) => new Date(second.data.date).getTime() - new Date(first.data.date).getTime())
      .map(async ({ data, path, url }) => ({
        author: data.author,
        date: isoDateSchema.parse(data.date),
        description: data.description,
        image: data.image,
        imageAlt: data.imageAlt,
        imageSrcSet: await coverSrcSet(data.image),
        metaDescription: data.metaDescription,
        metaTitle: data.metaTitle,
        path,
        readingTimeMinutes: readingTimeMinutes({ content: data.content, locale }),
        summary: data.excerpt ?? data.description,
        tags: data.tags ?? [],
        title: data.title,
        toc: await tableOfContents(data.content),
        updated: isoDateSchema.optional().parse(data.updated),
        url,
      })),
  )

export type BlogIndex = Awaited<ReturnType<typeof buildBlogIndex>>

export type BlogPost = BlogIndex[number]

const withName = ({ name, path }: { readonly name: unknown; readonly path: readonly string[] }): readonly string[] =>
  typeof name === "string" && name.length > 0 ? [...path, name] : path

export const collectBreadcrumbs = ({
  breadcrumbs = new Map<string, readonly string[]>(),
  folder,
  parents = [],
}: {
  readonly breadcrumbs?: Map<string, readonly string[]>
  readonly folder: Folder | Root
  readonly parents?: readonly string[]
}): ReadonlyMap<string, readonly string[]> => {
  const path = withName({ name: folder.name, path: parents })
  if (folder.type === "folder" && folder.index && !breadcrumbs.has(folder.index.url)) {
    breadcrumbs.set(folder.index.url, path)
  }

  let current = path
  for (const node of folder.children) {
    if (node.type === "separator") {
      current = withName({ name: node.name, path })
    } else if (node.type === "folder") {
      collectBreadcrumbs({ breadcrumbs, folder: node, parents: current })
    } else if (!breadcrumbs.has(node.url)) {
      breadcrumbs.set(node.url, current)
    }
  }

  return breadcrumbs
}

const buildSearchIndex = async ({
  locale,
  root,
  source,
}: {
  readonly locale: SupportedLocale
  readonly root: string
  readonly source: DocsSource
}) => {
  const breadcrumbs = collectBreadcrumbs({ folder: source.getPageTree(locale) })
  const indexes = await Promise.all(
    source.getPages(locale).map(async (page) => ({
      breadcrumbs: [...(breadcrumbs.get(page.url) ?? [])],
      description: page.data.description ?? "",
      id: page.url,
      structuredData: structure(await listChangelogEntries({ cwd: root, path: page.path, source: page.data.content }), DOCS_MDX_PLUGINS),
      title: page.data.title,
      url: page.url,
    })),
  )

  return createSearchAPI("advanced", { indexes }).export()
}

export const createContentIndexes = async ({ dated = false, root }: { readonly dated?: boolean; readonly root: string }) => {
  const [docsSource, blogSource] = await Promise.all([createDocsSource(root), createBlogSource(root)])
  const modifiedOf = dated ? datedDocs({ root, source: docsSource }) : UNDATED

  return {
    blog: (options: Omit<BlogIndexOptions, "source">) => buildBlogIndex({ ...options, source: blogSource }),
    docs: (locale: SupportedLocale) => buildDocsIndex({ locale, modifiedOf, source: docsSource }),
    locales: I18N.SUPPORTED_LOCALES,
    search: (locale: SupportedLocale) => buildSearchIndex({ locale, root, source: docsSource }),
  }
}

export type ContentIndexes = Awaited<ReturnType<typeof createContentIndexes>>
