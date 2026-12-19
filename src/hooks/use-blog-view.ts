import { useHydrated, useMatch, useNavigate } from "@tanstack/react-router"

import { BLOG_ARCHIVE, BLOG_SORT, type BlogSort, type BlogTag } from "~/src/data/blog"

import { ROUTES } from "~/src/routes"

export interface BlogView {
  readonly page?: number | undefined
  readonly q?: string | undefined
  readonly sort: BlogSort
  readonly tag?: BlogTag | undefined
}

const STATIC_VIEW: BlogView = { sort: BLOG_SORT.NEWEST }

const CLEARED_VIEW = { q: undefined, sort: BLOG_SORT.NEWEST, tag: undefined } as const

const READING_ZONE_RATIO = 2

const PIXELS = "px"

const cssLength = ({
  element,
  property,
}: {
  readonly element: Element
  readonly property: "scrollMarginTop" | "scrollPaddingTop"
}): number => Number(getComputedStyle(element)[property].replace(PIXELS, ""))

const revealArchive = (): void => {
  const archive = document.querySelector(`#${BLOG_ARCHIVE.SECTION_ID}`)
  if (archive === null) {
    return
  }

  const { top } = archive.getBoundingClientRect()

  const resting =
    cssLength({ element: archive, property: "scrollMarginTop" }) +
    cssLength({ element: document.documentElement, property: "scrollPaddingTop" })
  if (Math.round(top) < Math.round(resting) || top > window.innerHeight / READING_ZONE_RATIO) {
    archive.scrollIntoView({ block: "start" })
  }
}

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
