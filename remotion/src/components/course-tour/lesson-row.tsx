import { cn } from "../../lib/cn"
import { LESSON_ACCESS, type Lesson, outlineAt } from "../../lib/course-tour"
import { LockIcon } from "./lock-icon"
import { PlayIcon } from "./play-icon"
import { PreviewBadge } from "./preview-badge"

const NUMBER_DIGITS = 2

interface LessonRowProps {
  readonly focus: number
  readonly index: number
  readonly isActive: boolean
  readonly isCompact: boolean
  readonly lesson: Lesson
}

export function LessonRow({ focus, index, isActive, isCompact, lesson }: LessonRowProps) {
  const isOpen = lesson.access === LESSON_ACCESS.PREVIEW
  const Icon = isOpen ? PlayIcon : LockIcon

  return (
    <div
      className={cn("flex h-12 items-center gap-3.5 border-b border-hairline outline-2 outline-offset-2", {
        "h-9": isCompact,
        "rounded-md bg-muted px-2": isActive,
      })}
      style={{ outlineColor: outlineAt(focus) }}
    >
      <span className={cn("font-mono text-[13px] text-muted-foreground", { "text-[11px]": isCompact })}>
        {String(index + 1).padStart(NUMBER_DIGITS, "0")}
      </span>
      <span
        className={cn("min-w-0 grow truncate text-[16px] text-muted-foreground", {
          "font-medium": isActive,
          "text-[13px]": isCompact,
          "text-foreground": isActive || isOpen,
        })}
      >
        {lesson.title}
        {isOpen && !isCompact && <PreviewBadge />}
      </span>
      <Icon className={cn("size-3.25", { "size-2.75": isCompact })} />
    </div>
  )
}
