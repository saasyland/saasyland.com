import { Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { docsHead, docsStructuredDataHtml, loadChangelog } from "~/src/integrations/fumadocs/fumadocs.docs"

import { DocsNotFound } from "~/src/presentation/components/custom/default-not-found"
import { docsContent } from "~/src/presentation/components/custom/docs-content"
import { DocsPagePending } from "~/src/presentation/components/custom/docs-pending"

const ChangelogFirstPage = () => {
  const page = Route.useLoaderData()
  const t = useTranslations("components.custom.changelog-page")
  const content = docsContent.useContent({ article: { toc: page.toc, tocTitle: t("allDays") }, page })

  return (
    <>
      <script dangerouslySetInnerHTML={docsStructuredDataHtml(page)} type="application/ld+json" />
      <Suspense fallback={<DocsPagePending />} key={page.path}>
        {content}
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/project/changelog/")({
  component: ChangelogFirstPage,
  loader: () => loadChangelog(),
  head: docsHead,
  notFoundComponent: DocsNotFound,
  pendingComponent: DocsPagePending,
})
