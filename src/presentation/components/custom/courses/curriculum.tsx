import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ORDERING } from "~/src/modules/_core/constants/ordering"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons } from "~/src/modules/course/course.utils"

import { Accordion, AccordionContent, AccordionItem } from "~/src/presentation/components/shadcn/accordion"

import { CurriculumChapterHeading } from "~/src/presentation/components/custom/courses/curriculum-chapter-heading"
import { CurriculumLessons } from "~/src/presentation/components/custom/courses/curriculum-lessons"

import { CURRICULUM_CLASSES } from "~/src/presentation/styles/classes/courses"

interface CurriculumProps {
  readonly compact?: boolean
  readonly currentSlug?: string
  readonly page: Course["page"]
}

export const Curriculum = ({ compact = false, currentSlug, page }: CurriculumProps): JSX.Element => {
  const { chapters, viewer } = page

  if (chapters.length <= 1) {
    return <CurriculumLessons compact={compact} lessons={courseLessons(page)} page={page} />
  }

  const [firstChapter] = chapters
  const opened = chapters.find(({ lessons }) => lessons.some(({ slug }) => slug === currentSlug)) ?? firstChapter

  return (
    <Accordion
      allowsMultipleExpanded
      className="border-y border-border"
      defaultExpandedKeys={chapters.filter((chapter) => chapter === opened).map(({ id }) => id)}
    >
      {chapters.map((chapter, index) => (
        <AccordionItem className="border-border" id={chapter.id} key={chapter.id}>
          <CurriculumChapterHeading
            chapter={chapter}
            compact={compact}
            number={index + ORDERING.FIRST_POSITION}
            signedIn={viewer.signedIn}
          />
          <AccordionContent className="pb-3 [&_a]:no-underline">
            {!compact && Boolean(chapter.summary) && (
              <div className={cn(CURRICULUM_CLASSES.ROW, "px-3 pt-4 pb-1")}>
                <p className={cn(CURRICULUM_CLASSES.TITLE_COLUMN, "max-w-[68ch] text-body-sm text-pretty text-muted-foreground")}>
                  {chapter.summary}
                </p>
              </div>
            )}
            <CurriculumLessons compact={compact} lessons={chapter.lessons} page={page} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
