import type { JSX } from "react"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { formatClock } from "~/src/lib/time/duration"

export const KeyMomentTime = ({ seconds }: Pick<Lesson["detail"]["keyMoments"][number], "seconds">): JSX.Element => (
  <span className="w-12 shrink-0 text-spec text-ring tabular-nums">{formatClock(seconds * MILLISECONDS_PER_SECOND)}</span>
)
