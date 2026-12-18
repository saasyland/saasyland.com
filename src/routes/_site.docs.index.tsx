import { Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsHead, docsStructuredDataHtml, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { docsContent } from "~/src/presentation/components/custom/docs-content"
import { DocsIndexPending } from "~/src/presentation/components/custom/docs-pending"

const DocumentationIndexPage = () => {
  const page = Route.useLoaderData()
  const content = docsContent.useContent({ page })

  return (
    <>
      <script dangerouslySetInnerHTML={docsStructuredDataHtml(page)} type="application/ld+json" />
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
