import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"

import { LANDING_NAMESPACES } from "~/src/data/landing"

import { preloadLandingSections } from "~/src/lib/landing-sections"

import { comparedPostsQuery } from "~/src/presentation/components/custom/blog/compared-posts"
import { landingNotesQuery } from "~/src/presentation/components/custom/landing-page/sections/notes-section"

vi.mock("virtual:content-indexes", () => ({ loadBlogIndex: () => Promise.resolve([]) }))

describe("preload landing sections", () => {
  it("fills the notes, the compared posts and every landing namespace before the page renders", async () => {
    const queryClient = new QueryClient()

    await preloadLandingSections({ locale: I18N.DEFAULT_LOCALE, queryClient })

    expect(queryClient.getQueryData(landingNotesQuery(I18N.DEFAULT_LOCALE).queryKey)).toStrictEqual({ latest: [], lead: undefined })
    expect(queryClient.getQueryData(comparedPostsQuery(I18N.DEFAULT_LOCALE).queryKey)).toStrictEqual([])
    expect(
      LANDING_NAMESPACES.filter(
        (namespace) =>
          queryClient.getQueryState(messagesQueryOptions({ locale: I18N.DEFAULT_LOCALE, namespace }).queryKey)?.status !== "success",
      ),
    ).toStrictEqual([])
  })
})
