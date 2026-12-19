import { BLOG_ARCHIVE } from "~/src/data/blog"

import { cssLength } from "~/src/lib/css-length"

const READING_ZONE_RATIO = 2

export const revealArchive = (): void => {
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
