import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { COURSE_ACCESS_TEST_NAMES } from "~/src/modules/course/__test__/fixtures/course-access.messages"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { isPlayable, locateLesson } from "~/src/modules/lesson/lesson.utils"
import type { Video } from "~/src/modules/video/video.types"

import { present } from "~/src/lib/testing/lib/present"

import { ROUTES } from "~/src/routes"

export const COURSE_SLUG = "the-walkthrough"

export const COURSE_PATH = `${ROUTES.COURSES.INDEX}/${COURSE_SLUG}`

export const withOffer = (message: string): string => formattedText({ message, values: { offer: COURSE_ACCESS_TEST_NAMES.offer } })

export const withRedirect = ({ page, path }: { readonly page: string; readonly path: string }): string =>
  `${page}?${new URLSearchParams({ redirect: path }).toString()}`

export const PLAYBACK: Video["playback"] = {
  captions: [],
  poster: "/media/a.b/v/poster.webp",
  posterSmall: "/media/a.b/v/poster-960.webp",
  src: "/media/a.b/v/master.m3u8",
  storyboard: "/media/a.b/v/storyboard.vtt",
}

export const lesson = ({
  overrides = {},
  slug,
  title,
}: {
  readonly overrides?: Partial<Course["pageLesson"]>
  readonly slug: string
  readonly title: string
}): Course["pageLesson"] => {
  const written = {
    access: LESSON.ACCESS.PAID,
    captioned: false,
    chapterId: "chapter",
    completed: false,
    durationMs: 125_000,
    format: LESSON.FORMAT.VIDEO,
    id: `lesson-${slug}`,
    locked: false,
    positionMs: 0,
    slug,
    summary: `${title} summary.`,
    title,
    ...overrides,
  }

  return { recording: !Number.isInteger(written.durationMs), ...written }
}

export const page = ({
  lessons,
  viewer,
}: {
  readonly lessons: Course["pageLesson"][]
  readonly viewer: Course["page"]["viewer"]
}): Course["page"] => ({
  chapters: [
    { id: "chapter-one", lessons: lessons.slice(0, 2), summary: "", title: "Foundations" },
    { id: "chapter-two", lessons: lessons.slice(2), summary: "", title: "Product" },
  ],
  course: {
    cover: null,
    icon: COURSE.ICON.BOOK_OPEN,
    id: "course",
    kind: COURSE.KIND.COURSE,
    level: COURSE.LEVEL.BEGINNER,
    materials: 0,
    outcomes: [],
    prerequisites: [],
    slug: COURSE_SLUG,
    summary: "How it works.",
    title: "The walkthrough",
  },
  viewer,
})

export const GUEST_PAGE = page({
  lessons: [
    lesson({ overrides: { access: LESSON.ACCESS.PREVIEW }, slug: "boundaries", title: "Boundaries" }),
    lesson({ overrides: { access: LESSON.ACCESS.ACCOUNT, locked: true }, slug: "sessions", title: "Sessions" }),
    lesson({ overrides: { locked: true }, slug: "billing", title: "Billing" }),
    lesson({ overrides: { durationMs: null, locked: true }, slug: "coverage", title: "Coverage" }),
  ],
  viewer: { mustConfirmEmail: false, signedIn: false },
})

export const LEARNER_PAGE = page({
  lessons: [
    lesson({ overrides: { access: LESSON.ACCESS.PREVIEW, completed: true }, slug: "boundaries", title: "Boundaries" }),
    lesson({ overrides: { access: LESSON.ACCESS.ACCOUNT, positionMs: 42_500 }, slug: "sessions", title: "Sessions" }),
    lesson({ slug: "billing", title: "Billing" }),
    lesson({ overrides: { durationMs: null }, slug: "coverage", title: "Coverage" }),
  ],
  viewer: { mustConfirmEmail: false, signedIn: true },
})

export const CUSTOMER_PAGE = page({
  lessons: [
    lesson({ overrides: { access: LESSON.ACCESS.PREVIEW }, slug: "boundaries", title: "Boundaries" }),
    lesson({ overrides: { access: LESSON.ACCESS.ACCOUNT }, slug: "sessions", title: "Sessions" }),
    lesson({ overrides: { locked: true }, slug: "billing", title: "Billing" }),
  ],
  viewer: { mustConfirmEmail: false, signedIn: true },
})

export const lessonPageOf = ({
  detail = {},
  slug,
  source,
}: {
  readonly detail?: Partial<Lesson["detail"]>
  readonly slug: string
  readonly source: Course["page"]
}): Lesson["page"] => {
  const located = locateLesson({ lessons: courseLessons(source), slug })
  const entry = present(located.lesson)

  return {
    ...source,
    ...located,
    lesson: { ...entry, attachments: [], captionLocales: [], description: "", keyMoments: [], ...detail },
    withheld: false,
    ...(isPlayable(entry) && { playback: PLAYBACK }),
  }
}

export const WALKTHROUGH_ROW: Course["catalogueCourse"] = {
  completed: 0,
  cover: null,
  durationMs: 375_000,
  icon: COURSE.ICON.BOOK_OPEN,
  id: "course",
  kind: COURSE.KIND.COURSE,
  lessons: 4,
  level: COURSE.LEVEL.BEGINNER,
  paid: 2,
  previews: 1,
  recorded: 3,
  slug: COURSE_SLUG,
  summary: "How it works.",
  title: "The walkthrough",
}

export const COVER_KEY = "covers/0195a2b4-6c8d-7e9f-8a0b-00000000c0c0/0195a2b4-6c8d-7e9f-8a0b-0000000c0ve1.webp"

export const TUTORIAL_ROW: Course["catalogueCourse"] = {
  ...WALKTHROUGH_ROW,
  cover: COVER_KEY,
  durationMs: 0,
  id: "tutorial",
  kind: COURSE.KIND.TUTORIAL,
  lessons: 0,
  level: COURSE.LEVEL.ADVANCED,
  paid: 0,
  previews: 0,
  recorded: 0,
  slug: "code-walkthrough",
  summary: "A short one.",
  title: "One-off tutorial",
}

export const CATALOGUE: Course["catalogue"] = {
  courses: [WALKTHROUGH_ROW, TUTORIAL_ROW],
  viewer: { mustConfirmEmail: false, signedIn: false, unlocked: false },
}
