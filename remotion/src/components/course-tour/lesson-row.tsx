import type { Remotion } from "../../remotion.types"
import { Lock, Play } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "../../lib/cn"
import { LESSON_ACCESS, ringColor } from "../../lib/course-tour"

const NUMBER_DIGITS = 2

interface LessonRowProps {
  readonly focus: number
  readonly isActive: boolean
  readonly isCompact: boolean
  readonly lesson: Remotion["lesson"]
  readonly number: number
}

export function LessonRow({ focus, isActive, isCompact, lesson, number }: LessonRowProps) {
  const t = useTranslations("components.custom.lesson-meta.access")
  const isOpen = lesson.access === LESSON_ACCESS.PREVIEW

  return (
    <div
      className={cn(
        "flex h-12 items-center gap-3.5 border-b border-hairline outline-2 outline-offset-2 [&_svg]:size-3.25 [&_svg]:shrink-0",
        {
          "h-9 [&_svg]:size-2.75": isCompact,
          "rounded-md bg-muted px-2": isActive,
        },
      )}
      style={{ outlineColor: ringColor(focus) }}
    >
      <span className={cn("font-mono text-[13px] text-muted-foreground", { "text-[11px]": isCompact })}>
        {String(number).padStart(NUMBER_DIGITS, "0")}
      </span>
      <span
        className={cn("min-w-0 grow truncate text-[16px] text-muted-foreground", {
          "font-medium": isActive,
          "text-[13px]": isCompact,
          "text-foreground": isActive || isOpen,
        })}
      >
        {lesson.title}
        {isOpen && !isCompact && (
          <span className="ml-2.5 rounded-[3px] border border-ring/45 bg-ring/16 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.09em] text-ring uppercase">
            {t("preview")}
          </span>
        )}
      </span>
      {isOpen ? <Play className="fill-ring stroke-ring" /> : <Lock className="stroke-muted-foreground" />}
    </div>
  )
}
