import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import type { BadgeVariant } from "~/src/presentation/components/shadcn/badge"

export const COURSE_CARD_CLASSES = {
  CARD: "group rounded-lg bg-card",
  COVER: "size-full transition-transform duration-700 ease-exp motion-safe:group-hover:scale-103",
  LINK: "flex h-full overflow-hidden rounded-lg border border-border transition-colors duration-300 ease-exp group-hover:border-ring/40 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
} as const

export const CURRICULUM_CLASSES = {
  COMPACT_ROW: "grid grid-cols-[1rem_minmax(0,1fr)_auto] items-baseline gap-x-3",
  END_COLUMN: "col-[-2/-1]",
  MARK: "relative h-[1cap]",
  MARK_ICON: "absolute inset-0 m-auto",
  ROW: "grid grid-cols-[1rem_1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3",
  TITLE_COLUMN: "col-[-3/-2]",
} as const

export const KEY_MOMENT_CLASS = "flex w-full items-baseline gap-4 rounded-md px-3 py-2.5 text-left text-body-sm"

export const LESSON_ACCESS_BADGES: Record<Lesson["select"]["access"], BadgeVariant> = {
  [LESSON_ACCESS.ACCOUNT]: "neutral",
  [LESSON_ACCESS.PAID]: "neutral",
  [LESSON_ACCESS.PREVIEW]: "accent",
}

export const LOCKED_LESSON_LINK_CLASS =
  "font-medium text-foreground underline underline-offset-4 transition-colors duration-200 ease-exp hover:text-muted-foreground"

export const TRANSCRIPT_LIST_CLASS = "relative mt-4 h-96 overflow-y-auto overscroll-contain rounded-lg border border-border bg-card p-2"
