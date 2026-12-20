import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useLocale } from "use-intl/react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { useLessonPage } from "~/src/hooks/use-lesson-page"

import { LessonTranscriptCues } from "~/src/presentation/components/custom/courses/lesson-transcript-cues"

export const LessonTranscript = (): JSX.Element | undefined => {
  const locale = useLocale()
  const { course, lesson } = useLessonPage()

  const { data } = useSuspenseQuery(lessonPlaybackQuery({ courseSlug: course.slug, lessonSlug: lesson.slug }))

  const { captions } = data
  const [firstCaption] = captions
  const caption =
    captions.find((entry) => entry.locale === locale) ?? captions.find((entry) => entry.locale === I18N.DEFAULT_LOCALE) ?? firstCaption

  if (!caption) {
    return
  }

  return <LessonTranscriptCues caption={caption} key={caption.src} />
}
