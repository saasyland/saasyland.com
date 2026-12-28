import type { QueryClient } from "@tanstack/react-query"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { comparedPostsQuery } from "~/src/lib/blog/compared-posts"
import { landingNotesQuery } from "~/src/lib/landing/landing-notes"

interface LandingPage {
  readonly locale: I18n["locale"]
  readonly queryClient: QueryClient
}

const SECTION_PRELOADS: readonly ((page: LandingPage) => Promise<unknown>)[] = [
  ({ locale, queryClient }) => queryClient.query(comparedPostsQuery(locale)),
  ({ locale, queryClient }) => queryClient.query(landingNotesQuery(locale)),
]

export const preloadLandingSections = async (page: LandingPage): Promise<void> => {
  await Promise.all(SECTION_PRELOADS.map((preload) => preload(page)))
}
