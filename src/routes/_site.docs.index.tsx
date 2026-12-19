import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsHead, docsStructuredData, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { docsContent } from "~/src/presentation/components/custom/docs/docs-content"
import { DocsIndexPending } from "~/src/presentation/components/custom/docs/docs-pending"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

const DocumentationIndexPage = (): JSX.Element => {
  const page = Route.useLoaderData()
  const content = docsContent.useContent({ page })

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsIndexPending />} key={page.path}>
        {content}
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/")({
  component: DocumentationIndexPage,
  loader: () => loadDocsPage(),
  head: docsHead,
  pendingComponent: DocsIndexPending,
})
