import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { comparedPostsQuery } from "~/src/lib/blog/compared-posts"
import { landingNotesQuery } from "~/src/lib/landing/landing-notes"
import { preloadLandingSections } from "~/src/lib/landing/landing-sections"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

describe(preloadLandingSections, () => {
  it("reads the notes and the compared posts before the landing page renders", async () => {
    const queryClient = new QueryClient()

    await preloadLandingSections({ locale: I18N.DEFAULT_LOCALE, queryClient })

    expect(queryClient.getQueryData(landingNotesQuery(I18N.DEFAULT_LOCALE).queryKey)).toStrictEqual({ latest: [], lead: undefined })
    expect(queryClient.getQueryData(comparedPostsQuery(I18N.DEFAULT_LOCALE).queryKey)).toStrictEqual([])
  })
})
