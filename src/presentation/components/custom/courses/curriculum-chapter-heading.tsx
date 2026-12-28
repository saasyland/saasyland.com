import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Course } from "~/src/modules/course/course.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { AccordionTrigger } from "~/src/presentation/components/shadcn/accordion"

import { CurriculumChapterSummary } from "~/src/presentation/components/custom/courses/curriculum-chapter-summary"

import { CURRICULUM_CLASSES } from "~/src/presentation/styles/classes/courses"

interface CurriculumChapterHeadingProps {
  readonly chapter: Course["page"]["chapters"][number]
  readonly compact: boolean
  readonly number: number
  readonly signedIn: boolean
}

export const CurriculumChapterHeading = ({ chapter, compact, number, signedIn }: CurriculumChapterHeadingProps): JSX.Element => {
  const format = useFormat()

  return (
    <AccordionTrigger
      className={cn(
        "rounded-none border-0 bg-muted/60 px-3 text-left hover:bg-muted hover:no-underline focus-visible:ring-0 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring **:data-[slot=accordion-trigger-icon]:hidden",
        { "py-3.5": compact, "py-5": !compact },
      )}
    >
      <span
        className={cn("min-w-0 flex-1", {
          [CURRICULUM_CLASSES.COMPACT_ROW]: compact,
          [CURRICULUM_CLASSES.ROW]: !compact,
          "text-body-sm": compact,
          "text-title": !compact,
        })}
      >
        <span aria-hidden className="col-[1/-3] font-normal text-muted-foreground tabular-nums" data-slot="chapter-number">
          {format.number(number, I18N.FORMATS.number.position)}
        </span>
        <span className={cn(CURRICULUM_CLASSES.TITLE_COLUMN, "text-pretty text-foreground")} data-slot="chapter-title">
          {chapter.title}
        </span>
        <span className={cn(CURRICULUM_CLASSES.END_COLUMN, "flex items-baseline justify-end gap-4")}>
          {signedIn && (
            <span className="font-normal text-muted-foreground tabular-nums">
              {chapter.lessons.filter((lesson) => lesson.completed).length}/{chapter.lessons.length}
            </span>
          )}
          <span aria-hidden className={cn(CURRICULUM_CLASSES.MARK, "w-3 shrink-0")}>
            <span className={cn(CURRICULUM_CLASSES.MARK_ICON, "size-3")} data-slot="chapter-toggle">
              <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-muted-foreground transition-colors duration-200 ease-exp group-aria-expanded/accordion-trigger:bg-foreground" />
              <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted-foreground transition-[opacity,scale] duration-300 ease-exp group-aria-expanded/accordion-trigger:scale-y-0 group-aria-expanded/accordion-trigger:opacity-0 motion-reduce:transition-none" />
            </span>
          </span>
        </span>
        {!compact && <CurriculumChapterSummary chapter={chapter} />}
      </span>
    </AccordionTrigger>
  )
}
