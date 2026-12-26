import { BLOG_ARCHIVE } from "~/src/data/blog"

const READING_ZONE_RATIO = 2

interface ScrollOffset {
  readonly element: Element
  readonly property: "scrollMarginTop" | "scrollPaddingTop"
}

const scrollOffset = ({ element, property }: ScrollOffset): number => Number(getComputedStyle(element)[property].replace("px", ""))

const isOutsideReadingZone = (archive: Element): boolean => {
  const { top } = archive.getBoundingClientRect()
  const resting =
    scrollOffset({ element: archive, property: "scrollMarginTop" }) +
    scrollOffset({ element: document.documentElement, property: "scrollPaddingTop" })

  return Math.round(top) < Math.round(resting) || top > window.innerHeight / READING_ZONE_RATIO
}

export const revealArchive = (): void => {
  const archive = document.querySelector(`#${BLOG_ARCHIVE.SECTION_ID}`)

  if (archive && isOutsideReadingZone(archive)) {
    archive.scrollIntoView({ block: "start" })
  }
}
