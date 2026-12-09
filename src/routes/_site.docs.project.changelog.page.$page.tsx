import { Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"

import { docsHead, docsStructuredDataHtml, loadChangelogPage } from "~/src/integrations/fumadocs/fumadocs.docs"

import { changelogPage } from "~/src/presentation/components/custom/changelog-page"
import { DocsNotFound } from "~/src/presentation/components/custom/default-not-found"
import { DocsPagePending } from "~/src/presentation/components/custom/docs-pending"

const ChangelogPage = () => {
  const page = Route.useLoaderData()
  const content = changelogPage.useContent(page.path, page)

  return (
    <>
      <script dangerouslySetInnerHTML={docsStructuredDataHtml(page)} type="application/ld+json" />
      <Suspense key={page.path}>{content}</Suspense>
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
