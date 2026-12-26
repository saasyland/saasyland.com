import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { docsHead, docsStructuredData, loadChangelog } from "~/src/integrations/fumadocs/fumadocs.docs"

import { DocsContent } from "~/src/presentation/components/custom/docs/docs-content"
import { DocsNotFound } from "~/src/presentation/components/custom/docs/docs-not-found"
import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-page-pending"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

const ChangelogFirstPage = (): JSX.Element => {
  const page = Route.useLoaderData()
  const t = useTranslations("components.custom.changelog-page")

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsPagePending />} key={page.path}>
        <DocsContent page={page} toc={page.toc} tocTitle={t("allDays")} />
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
