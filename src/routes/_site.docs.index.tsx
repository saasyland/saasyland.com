import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsStructuredData, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { pageHead } from "~/src/lib/seo/page-head"

import { DocsContent } from "~/src/presentation/components/custom/docs/docs-content"
import { DocsIndexPending } from "~/src/presentation/components/custom/docs/docs-index-pending"
import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

const DocumentationIndexPage = (): JSX.Element => {
  const page = Route.useLoaderData()

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsIndexPending />} key={page.path}>
        <DocsContent page={page} />
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/")({
  component: DocumentationIndexPage,
  loader: () => loadDocsPage(),
  head: pageHead,
  pendingComponent: DocsIndexPending,
})
