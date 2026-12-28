import { createFileRoute, notFound } from "@tanstack/react-router"

import { pageHead } from "~/src/lib/seo/page-head"

export const Route = createFileRoute("/_site/_marketing/$")({
  loader: () => {
    throw notFound()
  },

  head: pageHead,
})
