import { type JSX, use } from "react"

import { CHANGELOG_PAGES } from "virtual:changelog-pages"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"

import { DocsArticle, type DocsArticleToc } from "~/src/presentation/components/custom/docs/docs-content"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

type ChangelogPageModule = Awaited<ReturnType<(typeof CHANGELOG_PAGES)[string]>>

type ChangelogPageProps = Pick<DocsPage, "description" | "title"> & DocsArticleToc

const pageImports = new Map(Object.entries(CHANGELOG_PAGES))
const loading = new Map<string, Promise<ChangelogPageModule>>()
const loaded = new Map<string, ChangelogPageModule>()

const loadPage = (path: string): Promise<ChangelogPageModule> => {
  const started = loading.get(path) ?? pageImports.get(path)?.()
  if (started === undefined) {
    throw new Error(`No changelog page at ${path}`)
  }

  loading.set(path, started)

  return started
}

const ChangelogPageContent = ({ description, path, title, toc, tocTitle }: ChangelogPageProps & { readonly path: string }): JSX.Element => {
  const { default: Mdx } = loaded.get(path) ?? use(loadPage(path))

  return (
    <DocsArticle description={description} title={title} toc={toc} tocTitle={tocTitle}>
      <Mdx components={mdxComponents} />
    </DocsArticle>
  )
}

export const changelogPage = {
  preload: async (path: string): Promise<void> => {
    loaded.set(path, await loadPage(path))
  },

  useContent: (props: ChangelogPageProps & { readonly path: string }): JSX.Element => <ChangelogPageContent {...props} />,
}
