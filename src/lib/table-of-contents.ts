interface Span {
  readonly height: number
  readonly top: number
}

export interface ReadingSection {
  readonly entry: Span
  readonly heading: number
  readonly url: string
}

export interface ReadingLayout {
  readonly glide: number
  readonly line: number
  readonly sections: readonly ReadingSection[]
}

interface ReadingFrame {
  readonly active: number
  readonly thumb: Span
}

const clampUnit = (value: number): number => Math.min(Math.max(value, 0), 1)

const mix = ({ from, progress, to }: { readonly from: number; readonly progress: number; readonly to: number }): number =>
  from + (to - from) * progress

export const readingFrame = ({
  glides,
  readingLayout: { glide, line, sections },
  scroll,
}: {
  readonly glides: boolean
  readonly readingLayout: ReadingLayout
  readonly scroll: number
}): ReadingFrame => {
  const position = scroll + line
  const next = sections.filter(({ heading }) => heading <= position).length
  const active = next - 1
  const [first] = sections
  const section = sections[active]
  const upcoming = sections[next]
  const current = section?.entry ?? { height: 0, top: first?.entry.top ?? 0 }

  if (glides && upcoming) {
    const departure = Math.max(section?.heading ?? line, upcoming.heading - glide)
    const progress = clampUnit((position - departure) / (upcoming.heading - departure))

    return {
      active,
      thumb: {
        height: mix({ from: current.height, progress, to: upcoming.entry.height }),
        top: mix({ from: current.top, progress, to: upcoming.entry.top }),
      },
    }
  }

  return { active, thumb: current }
}
