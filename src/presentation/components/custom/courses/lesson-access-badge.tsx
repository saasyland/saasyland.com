import type { ComponentProps, JSX } from "react"

import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"

const LESSON_ACCESS_BADGES: Record<Lesson["select"]["access"], BadgeVariant> = {
  [LESSON_ACCESS.ACCOUNT]: "neutral",
  [LESSON_ACCESS.PAID]: "neutral",
  [LESSON_ACCESS.PREVIEW]: "accent",
}

interface LessonAccessBadgeProps extends Omit<ComponentProps<typeof Badge>, "variant"> {
  readonly access: Lesson["select"]["access"]
}

export const LessonAccessBadge = ({ access, ...props }: LessonAccessBadgeProps): JSX.Element => (
  <Badge variant={LESSON_ACCESS_BADGES[access]} {...props} />
)
