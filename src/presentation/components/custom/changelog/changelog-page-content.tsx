import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { useChangelogContent } from "~/src/hooks/use-changelog-content"

import { DocsArticle } from "~/src/presentation/components/custom/docs/docs-article"
import { mdxComponents } from "~/src/presentation/components/custom/mdx/mdx-components"

const route = getRouteApi("/_site/docs/project/changelog/page/$page")

export const ChangelogPageContent = (): JSX.Element => {
  const t = useTranslations("components.custom.changelog-page")

  const { description, path, title, toc } = route.useLoaderData()
  const content = useChangelogContent(path)

  return (
    <DocsArticle description={description} title={title} toc={toc} tocTitle={t("allDays")}>
      <content.default components={mdxComponents} />
    </DocsArticle>
  )
}
