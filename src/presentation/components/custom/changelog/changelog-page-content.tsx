import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import { useChangelogContent } from "~/src/hooks/use-changelog-content"

import { DocsArticle } from "~/src/presentation/components/custom/docs/docs-article"
import { mdxComponents } from "~/src/presentation/components/custom/mdx"

interface ChangelogPageContentProps extends Pick<ComponentProps<typeof DocsArticle>, "description" | "title" | "toc"> {
  readonly path: string
}

export const ChangelogPageContent = ({ description, path, title, toc }: ChangelogPageContentProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-page")

  const { default: Mdx } = useChangelogContent(path)

  return (
    <DocsArticle description={description} title={title} toc={toc} tocTitle={t("allDays")}>
      <Mdx components={mdxComponents} />
    </DocsArticle>
  )
}
