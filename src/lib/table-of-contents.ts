export interface Span {
  readonly height: number
  readonly top: number
}

export interface ReadingLayout {
  readonly entries: readonly Span[]
  readonly glide: number
  readonly headings: readonly number[]
  readonly line: number
}

export interface ReadingFrame {
  readonly active: number
  readonly thumb: Span
}

const NO_SPAN: Span = { height: 0, top: 0 }

const clampUnit = (value: number): number => Math.min(Math.max(value, 0), 1)

const mix = ({ from, progress, to }: { readonly from: number; readonly progress: number; readonly to: number }): number =>
  from + (to - from) * progress

export const readingFrame = ({
  glides,
  readingLayout: { entries, glide, headings, line },
  scroll,
}: {
  readonly glides: boolean
  readonly readingLayout: ReadingLayout
  readonly scroll: number
}): ReadingFrame => {
  const position = scroll + line
  const next = headings.filter((top) => top <= position).length
  const active = next - 1
  const [firstEntry = NO_SPAN] = entries
  const current = entries[active] ?? { height: 0, top: firstEntry.top }
  const upcoming = entries[next]
  const arrival = headings[next] ?? Number.POSITIVE_INFINITY

  if (!glides || !upcoming || !Number.isFinite(arrival)) {
    return { active, thumb: current }
  }

  const departure = Math.max(headings[active] ?? line, arrival - glide)
  const progress = clampUnit((position - departure) / (arrival - departure))

  return {
    active,
    thumb: {
      height: mix({ from: current.height, progress, to: upcoming.height }),
      top: mix({ from: current.top, progress, to: upcoming.top }),
    },
  }
}
