import { useHydrated, useMatch, useNavigate } from "@tanstack/react-router"

import { BLOG_ARCHIVE, BLOG_SORT } from "~/src/data/blog"

import { revealArchive } from "~/src/lib/blog/reveal-archive"

import { ROUTES } from "~/src/routes"

export const useBlogView = () => {
  const hydrated = useHydrated()
  const navigate = useNavigate()

  const search = useMatch({ from: "/_site/_marketing/blog/", select: (match) => match.search, shouldThrow: false })

  const { page = BLOG_ARCHIVE.FIRST_PAGE, ...filters }: NonNullable<typeof search> =
    hydrated && search ? search : { sort: BLOG_SORT.NEWEST }

  const show = (next: typeof filters): void => {
    if (search) {
      void navigate({ replace: true, resetScroll: false, search: next, to: ROUTES.BLOG.INDEX }).then(revealArchive)

      return
    }

    void navigate({ hash: BLOG_ARCHIVE.SECTION_ID, search: next, to: ROUTES.BLOG.INDEX })
  }

  return {
    activeFilters: Number(Boolean(filters.tag)) + Number(filters.sort !== BLOG_SORT.NEWEST),

    clear: (): void => {
      show({ sort: BLOG_SORT.NEWEST })
    },

    filters,
    isIndex: Boolean(search),
    page,
    show,
  }
}
