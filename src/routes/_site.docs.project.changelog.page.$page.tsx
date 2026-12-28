import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsStructuredData, loadChangelogPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { pageHead } from "~/src/lib/seo/page-head"

import { ChangelogPageContent } from "~/src/presentation/components/custom/changelog/changelog-page-content"
import { DocsNotFound } from "~/src/presentation/components/custom/docs/docs-not-found"
import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-page-pending"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

const ChangelogPage = (): JSX.Element => {
  const page = Route.useLoaderData()

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsPagePending />} key={page.path}>
        <ChangelogPageContent />
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/project/changelog/page/$page")({
  component: ChangelogPage,
  loader: ({ params }) => loadChangelogPage(params.page),
  head: pageHead,
  notFoundComponent: DocsNotFound,
  pendingComponent: DocsPagePending,
})
