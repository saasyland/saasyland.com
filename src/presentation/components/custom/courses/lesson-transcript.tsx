import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { LessonTranscriptCues } from "~/src/presentation/components/custom/courses/lesson-transcript-cues"

export const LessonTranscript = (): JSX.Element | undefined => {
  const locale = getCurrentLocale()
  const { course, lesson } = useLessonPage()

  const { captions } = useSuspenseQuery(lessonPlaybackQuery({ courseSlug: course.slug, lessonSlug: lesson.slug })).data
  const [firstCaption] = captions
  const caption =
    captions.find((entry) => entry.locale === locale) ?? captions.find((entry) => entry.locale === I18N.DEFAULT_LOCALE) ?? firstCaption

  if (caption) {
    return <LessonTranscriptCues caption={caption} key={caption.src} />
  }
}
