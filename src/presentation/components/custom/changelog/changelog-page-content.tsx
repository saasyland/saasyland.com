import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { useChangelogContent } from "~/src/hooks/use-changelog-content"

import { DocsArticle } from "~/src/presentation/components/custom/docs/docs-article"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

const route = getRouteApi("/_site/docs/project/changelog/page/$page")

export const ChangelogPageContent = (): JSX.Element => {
  const t = useTranslations("components.custom.changelog-page")

  const { description, path, title, toc } = route.useLoaderData()
  const { default: Mdx } = useChangelogContent(path)

  return (
    <DocsArticle description={description} title={title} toc={toc} tocTitle={t("allDays")}>
      <Mdx components={mdxComponents} />
    </DocsArticle>
  )
}
