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
import type * as zod from "zod"

import { listChangelogEntries } from "~/src/integrations/fumadocs/fumadocs.changelog"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { i18n } from "~/src/integrations/fumadocs/fumadocs.i18n"
import { docsIcon } from "~/src/integrations/fumadocs/fumadocs.icons"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { Seo } from "~/src/modules/_core/types/seo"

import { pageDates } from "~/src/lib/build/page-dates"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { ROUTES } from "~/src/routes"

const MDX_PLUGINS = [remarkMdx]
const DOCS_MDX_PLUGINS = [remarkMdx, remarkSteps]

interface ContentFile {
  readonly path: string
  readonly source: string
}

interface Content {
  readonly content: string
}

type MetaFileData = zod.infer<typeof metaSchema>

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

const toDocsFile = ({
  path,
  source,
}: ContentFile): StaticSource<{
  metaData: MetaFileData
  pageData: Content & zod.infer<typeof fumadocsZodSchemas.docs>
}>["files"][number] => {
  if (path.endsWith(FUMADOCS.META_FILE_EXTENSION)) {
    return { data: metaSchema.parse(JSON.parse(source)), path, type: "meta" }
  }

  const { content, data } = frontmatter(source)

  return { data: { ...fumadocsZodSchemas.docs.parse(data), content }, path, type: "page" }
}

const toBlogFile = ({
  path,
  source,
}: ContentFile): StaticSource<{
  metaData: MetaFileData
  pageData: Content & zod.infer<typeof fumadocsZodSchemas.blog>
}>["files"][number] => {
  const { content, data } = frontmatter(source)

  return { data: { ...fumadocsZodSchemas.blog.parse(data), content }, path, type: "page" }
}

const createDocsSource = async (root: string) => {
  const files = await readContent({ directory: FUMADOCS.DOCS.DIRECTORY, pattern: FUMADOCS.DOCS.FILES, root })

  return loader({ baseUrl: ROUTES.DOCS.INDEX, i18n, icon: docsIcon, source: { files: files.map((file) => toDocsFile(file)) } })
}

const createBlogSource = async (root: string) => {
  const files = await readContent({ directory: FUMADOCS.BLOG.DIRECTORY, pattern: FUMADOCS.BLOG.FILES, root })

  return loader({ baseUrl: ROUTES.BLOG.INDEX, i18n, source: { files: files.map((file) => toBlogFile(file)) } })
}

type DocsSource = Awaited<ReturnType<typeof createDocsSource>>

export const readingTimeMinutes = ({ content, locale }: { readonly content: string; readonly locale: I18n["locale"] }): number => {
  const segmenter = new Intl.Segmenter(locale, { granularity: "word" })
  const words = structure(content, MDX_PLUGINS)
    .contents.flatMap((record) => Array.from(segmenter.segment(record.content), ({ isWordLike }) => isWordLike))
    .filter((isWordLike) => isWordLike === true)

  return Math.max(1, Math.round(words.length / FUMADOCS.WORDS_PER_MINUTE))
}

export const tableOfContents = async (content: string) => fumadocsZodSchemas.toc.parse(await getTableOfContents(content, MDX_PLUGINS))

const placeOf = ({ title, tree, url }: { readonly title: string; readonly tree: Root; readonly url: string }) => {
  const folders = getBreadcrumbItems(url, tree)
  const [parent] = folders.toReversed()
  const trail = [{ name: tree.name, url: ROUTES.DOCS.INDEX }, ...folders, { name: title, url }]
  const names = new Map<string, string>()

  for (const crumb of fumadocsZodSchemas.breadcrumbs.parse(trail.filter((item) => typeof item.url === "string"))) {
    names.set(crumb.url, names.get(crumb.url) ?? crumb.name)
  }

  return {
    breadcrumbs: Array.from(names, ([pathname, name]) => ({ name, pathname })),
    section: fumadocsZodSchemas.section.parse(parent?.name),
  }
}

const buildDocsIndex = async ({
  dateOf,
  locale,
  source,
}: Partial<Seo["pageDates"]> & {
  readonly locale: I18n["locale"]
  readonly source: DocsSource
}) => {
  const tree = source.getPageTree(locale)

  return {
    pages: Object.fromEntries(
      source.getPages(locale).map((page) => [
        page.slugs.join(FUMADOCS.SLUG_SEPARATOR),
        {
          ...placeOf({ title: page.data.title, tree, url: page.url }),
          description: page.data.description ?? "",
          locale,
          metaDescription: page.data.metaDescription,
          metaTitle: page.data.metaTitle,
          ...(dateOf && { modified: dateOf({ locale, pathname: page.url }) }),
          path: page.path,
          pathname: page.url,
          title: page.data.title,
        },
      ]),
    ),
    tree: await source.serializePageTree(tree),
  }
}

interface BlogIndexOptions {
  readonly coverSrcSet: (image?: string) => Promise<string>
  readonly locale: I18n["locale"]
}

const buildBlogIndex = ({
  coverSrcSet,
  locale,
  source,
}: BlogIndexOptions & {
  readonly source: Awaited<ReturnType<typeof createBlogSource>>
}) =>
  Promise.all(
    source
      .getPages(locale)
      .filter((page) => page.data.published)
      .toSorted((first, second) => new Date(second.data.date).getTime() - new Date(first.data.date).getTime())
      .map(async ({ data, path, url }) => ({
        author: data.author,
        date: fumadocsZodSchemas.isoDate.parse(data.date),
        description: data.description,
        image: data.image,
        imageAlt: data.imageAlt,
        imageSrcSet: await coverSrcSet(data.image),
        metaDescription: data.metaDescription,
        metaTitle: data.metaTitle,
        path,
        readingTimeMinutes: readingTimeMinutes({ content: data.content, locale }),
        summary: data.excerpt ?? data.description,
        tags: data.tags,
        title: data.title,
        toc: await tableOfContents(data.content),
        updated: fumadocsZodSchemas.isoDate.optional().parse(data.updated),
        url,
      })),
  )

const withName = ({ name, path }: { readonly name: Folder["name"]; readonly path: readonly string[] }): readonly string[] =>
  typeof name === "string" ? [...path, name].filter(Boolean) : path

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
  readonly locale: I18n["locale"]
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

  return fumadocsZodSchemas.exportedIndex.parse(await createSearchAPI("advanced", { indexes }).export())
}

export const createContentIndexes = async ({ dated = false, root }: { readonly dated?: boolean; readonly root: string }) => {
  const [docsSource, blogSource, dating] = await Promise.all([createDocsSource(root), createBlogSource(root), dated && pageDates(root)])

  return {
    blog: (options: BlogIndexOptions) => buildBlogIndex({ ...options, source: blogSource }),
    docs: (locale: I18n["locale"]) => buildDocsIndex({ ...dating, locale, source: docsSource }),
    locales: I18N.SUPPORTED_LOCALES,
    search: (locale: I18n["locale"]) => buildSearchIndex({ locale, root, source: docsSource }),
  }
}
