import { useHydrated, useMatch, useNavigate } from "@tanstack/react-router"

import { BLOG_ARCHIVE, BLOG_SORT, type BlogSort, type BlogTag } from "~/src/data/blog"

import { revealArchive } from "~/src/lib/reveal-archive"

import { ROUTES } from "~/src/routes"

export interface BlogView {
  readonly page?: number | undefined
  readonly q?: string | undefined
  readonly sort: BlogSort
  readonly tag?: BlogTag | undefined
}

const STATIC_VIEW: BlogView = { sort: BLOG_SORT.NEWEST }

const CLEARED_VIEW = { q: undefined, sort: BLOG_SORT.NEWEST, tag: undefined } as const

export const useBlogView = () => {
  const hydrated = useHydrated()
  const navigate = useNavigate()

  const search = useMatch({ from: "/_site/_marketing/blog/", select: (match) => match.search, shouldThrow: false })

  const view: BlogView = hydrated && search !== undefined ? search : STATIC_VIEW

  const update = (next: Partial<BlogView>): void => {
    if (search === undefined) {
      void navigate({ hash: BLOG_ARCHIVE.SECTION_ID, search: { ...STATIC_VIEW, ...next }, to: ROUTES.BLOG.INDEX })

      return
    }

    void navigate({ replace: true, resetScroll: false, search: { ...search, page: undefined, ...next }, to: ROUTES.BLOG.INDEX }).then(
      revealArchive,
    )
  }

  return {
    clear: (): void => {
      update(CLEARED_VIEW)
    },

    isIndex: search !== undefined,
    update,
    view,
  }
}
