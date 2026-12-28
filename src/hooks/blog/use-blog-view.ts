import { useHydrated, useMatch, useRouter } from "@tanstack/react-router"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { revealArchive } from "~/src/lib/blog/reveal-archive"

import { ROUTES, ROUTE_IDS } from "~/src/routes"

export const useBlogView = () => {
  const hydrated = useHydrated()
  const router = useRouter()

  const search = useMatch({ from: ROUTE_IDS.BLOG.INDEX, select: (match) => match.search, shouldThrow: false })

  const { page = BLOG.ARCHIVE.FIRST_PAGE, ...filters }: NonNullable<typeof search> =
    hydrated && search ? search : { sort: BLOG.SORT.NEWEST }

  const browse = async (next: typeof filters): Promise<void> => {
    if (search) {
      await router.navigate({ replace: true, resetScroll: false, search: next, to: ROUTES.BLOG.INDEX })
      revealArchive()

      return
    }

    await router.navigate({ hash: BLOG.ARCHIVE.SECTION_ID, search: next, to: ROUTES.BLOG.INDEX })
  }

  return {
    activeFilters: Number(Boolean(filters.tag)) + Number(filters.sort !== BLOG.SORT.NEWEST),

    clear: (): void => {
      void browse({ sort: BLOG.SORT.NEWEST })
    },

    filters,
    isIndex: Boolean(search),
    page,

    show: (next: typeof filters): void => {
      void browse(next)
    },
  }
}
