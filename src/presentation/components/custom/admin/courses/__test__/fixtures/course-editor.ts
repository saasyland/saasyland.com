import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import type { Video } from "~/src/modules/video/video.types"

import { PUBLISHED_COURSE } from "~/src/presentation/components/custom/admin/courses/__test__/fixtures/courses"

import { ROUTES } from "~/src/routes"

const LESSON_ID = "lesson-boundaries"

export const EDITED_COURSE = { ...PUBLISHED_COURSE, outcomes: { [I18N.SUPPORTED_LOCALE.EN_US]: ["Ship it"] } }

export const DRAFT_COURSE_ID = "01960000-0000-7000-8000-00000000c002"

export const CREATED_COURSE_ID = "01960000-0000-7000-8000-00000000c009"

export const COURSE_PATH = `${ROUTES.ADMIN.COURSES.INDEX}/${EDITED_COURSE.id}`

export const LESSON_PATH = `${COURSE_PATH}/lessons/${LESSON_ID}`

export const COURSE_ROWS = [
  {
    id: EDITED_COURSE.id,
    kind: COURSE.KIND.COURSE,
    lessons: 2,
    position: 1,
    slug: EDITED_COURSE.slug,
    status: COURSE.STATUS.PUBLISHED,
    title: EDITED_COURSE.title,
    updatedAt: EDITED_COURSE.updatedAt,
  },
  {
    id: DRAFT_COURSE_ID,
    kind: COURSE.KIND.TUTORIAL,
    lessons: 0,
    position: 2,
    slug: "one-off",
    status: COURSE.STATUS.DRAFT,
    title: { [I18N.SUPPORTED_LOCALE.EN_US]: "One-off tutorial" },
    updatedAt: EDITED_COURSE.updatedAt,
  },
]

export const RECORDING = {
  captionLocales: [I18N.SUPPORTED_LOCALE.EN_US],
  durationMs: 125_000,
  height: 1080,
  id: "video-recording",
  lessonCount: 1,
  sizeBytes: 48_000_000,
  title: "Boundaries take",
  width: 1920,
}

export const PLAYBACK: Video["playback"] = {
  captions: [],
  poster: "/media/a.b/video-recording/poster.webp",
  posterSmall: "/media/a.b/video-recording/poster-960.webp",
  src: "/media/a.b/video-recording/master.m3u8",
  storyboard: "/media/a.b/video-recording/storyboard.vtt",
}

export const FILE = {
  fileName: "slides.pdf",
  id: "attachment-file",
  kind: LESSON_ATTACHMENT.KIND.FILE,
  lessonId: LESSON_ID,
  position: 1,
  sizeBytes: 2_500_000,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides" },
}

export const LINK = {
  id: "attachment-link",
  kind: LESSON_ATTACHMENT.KIND.LINK,
  lessonId: LESSON_ID,
  position: 2,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course docs" },
  url: "/docs/features/courses",
}

export const EDITED_LESSON: Course["editorLesson"] = {
  access: LESSON.ACCESS.PREVIEW,
  attachments: [FILE, LINK],
  chapterId: "chapter-one",
  description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Read the code." },
  format: LESSON.FORMAT.VIDEO,
  id: LESSON_ID,
  keyMoments: [{ label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Install" }, seconds: 75 }],
  position: 1,
  slug: "boundaries",
  status: LESSON.STATUS.PUBLISHED,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start here." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Boundaries" },
  video: RECORDING,
}

const PAID_LESSON = { ...EDITED_LESSON, access: LESSON.ACCESS.PAID, attachments: [], description: {}, keyMoments: [], video: null }

export const EDITOR: Course["editor"] = {
  chapters: [
    {
      id: "chapter-one",
      lessons: [
        EDITED_LESSON,
        {
          ...PAID_LESSON,
          id: "lesson-sessions",
          position: 2,
          slug: "sessions",
          status: LESSON.STATUS.DRAFT,
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Sessions" },
        },
        {
          ...PAID_LESSON,
          id: "lesson-billing",
          position: 3,
          slug: "billing",
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Billing" },
          upload: {
            createdAt: EDITED_COURSE.createdAt,
            failure: VIDEO_UPLOAD.FAILURE.ENCODING,
            fileName: "billing.mp4",
            id: "upload-billing",
            sizeBytes: 2_000_000,
            status: VIDEO_UPLOAD.STATUS.FAILED,
            uploadedBytes: 2_000_000,
          },
        },
        {
          ...PAID_LESSON,
          format: LESSON.FORMAT.TEXT,
          id: "lesson-glossary",
          position: 4,
          slug: "glossary",
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Glossary" },
        },
      ],
      position: 1,
      summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Where everything starts." },
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Foundations" },
    },
    { id: "chapter-two", lessons: [], position: 2, summary: {}, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Product" } },
  ],
  course: EDITED_COURSE,
}

export const editorWithLesson = (lesson: Partial<Course["editorLesson"]>): Course["editor"] => ({
  chapters: [
    {
      id: "chapter-one",
      lessons: [{ ...EDITED_LESSON, ...lesson }],
      position: 1,
      summary: {},
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Foundations" },
    },
  ],
  course: EDITED_COURSE,
})
