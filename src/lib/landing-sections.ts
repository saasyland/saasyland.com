import type { QueryClient } from "@tanstack/react-query"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { LANDING_NAMESPACES } from "~/src/data/landing"

import { comparedPostsQuery } from "~/src/presentation/components/custom/blog/compared-posts"
import { landingNotesQuery } from "~/src/presentation/components/custom/landing-page/sections/notes-section"

export const preloadLandingSections = async ({
  locale,
  queryClient,
}: {
  readonly locale: SupportedLocale
  readonly queryClient: QueryClient
}): Promise<void> => {
  await Promise.all([
    queryClient.query(landingNotesQuery(locale)),
    queryClient.query(comparedPostsQuery(locale)),
    preloadNamespaces({ locale, namespaces: LANDING_NAMESPACES, queryClient }),
  ])
}
