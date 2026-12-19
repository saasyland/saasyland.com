import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { docsHead, docsStructuredData, loadChangelog } from "~/src/integrations/fumadocs/fumadocs.docs"

import { DocsNotFound } from "~/src/presentation/components/custom/default-not-found"
import { docsContent } from "~/src/presentation/components/custom/docs/docs-content"
import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-pending"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

const ChangelogFirstPage = (): JSX.Element => {
  const page = Route.useLoaderData()
  const t = useTranslations("components.custom.changelog-page")
  const content = docsContent.useContent({ article: { toc: page.toc, tocTitle: t("allDays") }, page })

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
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
