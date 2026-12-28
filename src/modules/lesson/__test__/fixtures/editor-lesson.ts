import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

export const editorLesson = (id: string): Course["editorLesson"] => ({
  access: LESSON.ACCESS.PAID,
  attachments: [],
  chapterId: "chapter",
  description: {},
  format: LESSON.FORMAT.VIDEO,
  id,
  keyMoments: [],
  position: 1,
  slug: id,
  status: LESSON.STATUS.DRAFT,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: id },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: id },
  video: null,
})
