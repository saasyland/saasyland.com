import type { TOCItemType } from "fumadocs-core/toc"

import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"
import type { TableOfContents } from "~/src/modules/_core/types/table-of-contents"

import { readingFrame } from "~/src/lib/docs/table-of-contents"
import { decodeUri } from "~/src/lib/encoding/decode-uri"

const READING_LINE_RATIO = 0.25
const CENTER = 0.5
const THUMB_TOP = "--thumb-top"
const THUMB_HEIGHT = "--thumb-height"
const UNMEASURED: TableOfContents["layout"] = { glide: 0, line: 0, sections: [] }

type ReadingItems = readonly Pick<TOCItemType, "url">[]

const measure = ({ items, list }: { readonly items: ReadingItems; readonly list: HTMLElement }): TableOfContents["layout"] => {
  const anchors = list.querySelectorAll("a")
  const sections = items.flatMap(({ url }, index): TableOfContents["section"][] => {
    const anchor = anchors.item(index)
    const id = decodeUri(anchor.hash.slice(1))

    const heading = document.querySelector(`#${CSS.escape(id)}`)?.getBoundingClientRect()
    if (heading && heading.height > 0) {
      return [{ entry: { height: anchor.offsetHeight, top: anchor.offsetTop }, heading: heading.top + globalThis.scrollY, url }]
    }

    return []
  })
  const viewport = document.documentElement.clientHeight
  const line = viewport * READING_LINE_RATIO

  return { glide: viewport - line, line, sections }
}

const keepInView = ({
  entry: { height, top },
  isReduced,
  list,
}: {
  readonly entry: TableOfContents["section"]["entry"]
  readonly isReduced: boolean
  readonly list: HTMLElement
}): void => {
  if (top < list.scrollTop || top + height > list.scrollTop + list.clientHeight) {
    list.scrollTo({ behavior: isReduced ? "instant" : "smooth", top: top + (height - list.clientHeight) * CENTER })
  }
}

export const trackReading = ({
  items,
  list,
  onSection,
}: {
  readonly items: ReadingItems
  readonly list: HTMLElement
  readonly onSection: (url: string) => void
}): (() => void) => {
  const motion = globalThis.matchMedia(PAGE_MOTION.REDUCED_QUERY)
  const controller = new AbortController()
  const { signal } = controller
  let layout = UNMEASURED
  let shown = Number.NaN
  let frame = 0

  const render = (): void => {
    frame = 0
    const { active, thumb } = readingFrame({ glides: !motion.matches, readingLayout: layout, scroll: globalThis.scrollY })
    list.style.setProperty(THUMB_TOP, `${thumb.top}px`)
    list.style.setProperty(THUMB_HEIGHT, String(thumb.height))
    if (active === shown) {
      return
    }

    shown = active
    const section = layout.sections[active]
    onSection(section?.url ?? "")
    if (section) {
      keepInView({ entry: section.entry, isReduced: motion.matches, list })
    }
  }
  const schedule = (): void => {
    if (frame === 0) {
      frame = requestAnimationFrame(render)
    }
  }
  const remeasure = (): void => {
    layout = measure({ items, list })
    schedule()
  }

  const observer = new ResizeObserver(remeasure)
  observer.observe(document.documentElement)
  observer.observe(list)
  globalThis.addEventListener("scroll", schedule, { passive: true, signal })
  globalThis.addEventListener("resize", remeasure, { signal })
  motion.addEventListener("change", schedule, { signal })

  return () => {
    controller.abort()
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
}
