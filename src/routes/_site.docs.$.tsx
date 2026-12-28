import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsStructuredData, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { pageHead } from "~/src/lib/seo/page-head"

import { DocsContent } from "~/src/presentation/components/custom/docs/docs-content"
import { DocsNotFound } from "~/src/presentation/components/custom/docs/docs-not-found"
import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-page-pending"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

const DocumentationPage = (): JSX.Element => {
  const page = Route.useLoaderData()

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsPagePending />} key={page.path}>
        <DocsContent page={page} />
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/$")({
  component: DocumentationPage,
  loader: ({ params }) => loadDocsPage(params._splat),
  head: pageHead,
  notFoundComponent: DocsNotFound,
  pendingComponent: DocsPagePending,
})
