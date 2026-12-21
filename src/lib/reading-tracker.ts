import { REDUCED_MOTION_QUERY } from "~/src/modules/_core/constants/motion"

import { decodeUri } from "~/src/lib/decode-uri"
import { type ReadingLayout, type ReadingSection, readingFrame } from "~/src/lib/table-of-contents"

const READING_LINE_RATIO = 0.25
const CENTER = 0.5
const THUMB_TOP = "--thumb-top"
const THUMB_HEIGHT = "--thumb-height"
const UNMEASURED: ReadingLayout = { glide: 0, line: 0, sections: [] }

type ReadingItems = readonly { readonly url: string }[]

const measure = ({ items, list }: { readonly items: ReadingItems; readonly list: HTMLElement }): ReadingLayout => {
  const anchors = list.querySelectorAll("a")
  const sections = items.flatMap(({ url }, index): ReadingSection[] => {
    const anchor = anchors.item(index)
    const id = decodeUri(anchor.hash.slice(1))

    const heading = document.querySelector(`#${CSS.escape(id)}`)
    if (!heading) {
      return []
    }

    const { height, top } = heading.getBoundingClientRect()
    if (height === 0) {
      return []
    }

    return [{ entry: { height: anchor.offsetHeight, top: anchor.offsetTop }, heading: top + globalThis.scrollY, url }]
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
  readonly entry: ReadingSection["entry"]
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
  const motion = globalThis.matchMedia(REDUCED_MOTION_QUERY)
  const controller = new AbortController()
  const { signal } = controller
  let layout = UNMEASURED
  let shown = Number.NaN
  let frame = 0

  const render = (): void => {
    frame = 0
    const { active, thumb } = readingFrame({ glides: !motion.matches, readingLayout: layout, scroll: globalThis.scrollY })
    list.style.setProperty(THUMB_TOP, `${String(thumb.top)}px`)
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
