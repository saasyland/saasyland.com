import { createFileRoute, notFound } from "@tanstack/react-router"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { notFoundHead } from "~/src/lib/seo/not-found"

export const Route = createFileRoute("/_site/_marketing/$")({
  loader: () => {
    throw notFound()
  },

  head: () => notFoundHead(getCurrentLocale()),
})
