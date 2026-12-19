import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { docsHead, docsStructuredData, loadChangelogPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { changelogPage } from "~/src/presentation/components/custom/changelog/changelog-page-content"
import { DocsNotFound } from "~/src/presentation/components/custom/default-not-found"
import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-pending"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

const ChangelogPage = (): JSX.Element => {
  const page = Route.useLoaderData()
  const t = useTranslations("components.custom.changelog-page")
  const content = changelogPage.useContent({ ...page, tocTitle: t("allDays") })

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsPagePending />} key={page.path}>
        {content}
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/project/changelog/page/$page")({
  component: ChangelogPage,
  loader: ({ params }) => loadChangelogPage(params.page),
  head: docsHead,
  notFoundComponent: DocsNotFound,
  pendingComponent: DocsPagePending,
})
