import { type JSX, use } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { loadChangelogContent, loadedChangelogContent } from "~/src/integrations/fumadocs/fumadocs.changelog-content"

import { DocsArticle } from "~/src/presentation/components/custom/docs/docs-article"
import { mdxComponents } from "~/src/presentation/components/custom/mdx/mdx-components"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.DOCS.PROJECT.CHANGELOG.PAGE)

export const ChangelogPageContent = (): JSX.Element => {
  const t = useTranslations("components.custom.changelog-page")

  const { description, path, title, toc } = route.useLoaderData()
  const content = loadedChangelogContent(path) ?? use(loadChangelogContent(path))

  return (
    <DocsArticle description={description} title={title} toc={toc} tocTitle={t("allDays")}>
      <content.default components={mdxComponents} />
    </DocsArticle>
  )
}
