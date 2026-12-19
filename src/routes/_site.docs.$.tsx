import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsHead, docsStructuredData, loadDocsPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { DocsNotFound } from "~/src/presentation/components/custom/default-not-found"
import { docsContent } from "~/src/presentation/components/custom/docs/docs-content"
import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-pending"
import { StructuredData } from "~/src/presentation/components/custom/structured-data"

const DocumentationPage = (): JSX.Element => {
  const page = Route.useLoaderData()
  const content = docsContent.useContent({ page })

  return (
    <>
      <StructuredData data={docsStructuredData(page)} />
      <Suspense fallback={<DocsPagePending />} key={page.path}>
        {content}
      </Suspense>
    </>
  )
}

export const Route = createFileRoute("/_site/docs/$")({
  component: DocumentationPage,
  loader: ({ params }) => loadDocsPage(params._splat),
  head: docsHead,
  notFoundComponent: DocsNotFound,
  pendingComponent: DocsPagePending,
})
