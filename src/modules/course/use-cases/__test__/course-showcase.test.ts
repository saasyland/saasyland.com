import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { IDS, LESSON_IDS, USERS, makeTextLesson, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { courseShowcaseQuery } from "~/src/modules/course/use-cases/get-course-showcase"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const EXTRA_COURSES = 4
const EXTRA_LESSONS = 4
const FIRST_EXTRA_POSITION = 4
const SHOWCASED_SLUGS = ["boundaries", "sessions", "billing", "coverage", "extra-0", "extra-1"]

vi.mock(import("~/src/modules/lesson/lesson.server"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const showcase = (locale: typeof I18N.SUPPORTED_LOCALE.EN_US | typeof I18N.SUPPORTED_LOCALE.PL_PL = I18N.SUPPORTED_LOCALE.EN_US) =>
  executeQuery(courseShowcaseQuery({ locale }))

beforeEach(async () => {
  signOut()
  await seedCatalogue()
})

describe("getCourseShowcase", () => {
  it("lists the published courses in catalogue order with their counts and first lessons", async () => {
    await expect(showcase()).resolves.toStrictEqual([
      {
        cover: null,
        durationMs: 375_000,
        icon: COURSE.ICON.BOOK_OPEN,
        id: IDS.COURSE,
        kind: COURSE.KIND.COURSE,
        lessonCount: 4,
        lessons: [
          {
            access: LESSON.ACCESS.PREVIEW,
            durationMs: 125_000,
            format: LESSON.FORMAT.VIDEO,
            locked: false,
            recording: false,
            slug: "boundaries",
            title: "Boundaries",
          },
          {
            access: LESSON.ACCESS.ACCOUNT,
            durationMs: 125_000,
            format: LESSON.FORMAT.VIDEO,
            locked: true,
            recording: false,
            slug: "sessions",
            title: "Sessions",
          },
          {
            access: LESSON.ACCESS.PAID,
            durationMs: 125_000,
            format: LESSON.FORMAT.VIDEO,
            locked: true,
            recording: false,
            slug: "billing",
            title: "Billing",
          },
          {
            access: LESSON.ACCESS.PAID,
            durationMs: null,
            format: LESSON.FORMAT.VIDEO,
            locked: true,
            recording: true,
            slug: "coverage",
            title: "Coverage",
          },
        ],
        level: COURSE.LEVEL.BEGINNER,
        previewCount: 1,
        recordedCount: 3,
        slug: "the-walkthrough",
        title: "The walkthrough",
      },
      {
        cover: null,
        durationMs: 0,
        icon: COURSE.ICON.BOOK_OPEN,
        id: IDS.TUTORIAL,
        kind: COURSE.KIND.TUTORIAL,
        lessonCount: 0,
        lessons: [],
        level: COURSE.LEVEL.BEGINNER,
        previewCount: 0,
        recordedCount: 0,
        slug: "one-off",
        title: "One-off tutorial",
      },
    ])
  })

  it("localizes course and lesson titles and falls back to English", async () => {
    const courses = await showcase(I18N.SUPPORTED_LOCALE.PL_PL)

    expect(courses.map(({ lessons, title }) => [title, lessons.map((entry) => entry.title)])).toStrictEqual([
      ["Przewodnik", ["Granice", "Sessions", "Billing", "Coverage"]],
      ["One-off tutorial", []],
    ])
  })

  it("shows only the first courses, each with its full counts", async () => {
    await db.insert(course).values(
      Array.from({ length: EXTRA_COURSES }, (_, index) => ({
        id: `01960000-0000-7000-8000-00000000c2${String(index).padStart(2, "0")}`,
        position: 0,
        slug: `lead-${index}`,
        status: COURSE.STATUS.PUBLISHED,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "First in the catalogue." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: `Lead ${index}` },
      })),
    )
    await db.insert(lesson).values(
      Array.from({ length: EXTRA_LESSONS }, (_, index) => ({
        chapterId: IDS.CHAPTER_TWO,
        courseId: IDS.COURSE,
        id: `01960000-0000-7000-8000-00000000a1${String(index).padStart(2, "0")}`,
        position: FIRST_EXTRA_POSITION + index,
        slug: `extra-${index}`,
        status: LESSON.STATUS.PUBLISHED,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "More." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: `Extra ${index}` },
      })),
    )

    const courses = await showcase()

    expect(courses).toHaveLength(COURSE.SHOWCASE.COURSES)
    expect(courses.map(({ lessonCount, lessons, slug }) => [slug, lessonCount, lessons.length])).toStrictEqual([
      ["lead-0", 0, 0],
      ["lead-1", 0, 0],
      ["lead-2", 0, 0],
      ["lead-3", 0, 0],
      ["the-walkthrough", 8, COURSE.SHOWCASE.LESSONS],
    ])
    expect(courses.at(-1)?.lessons.map(({ slug }) => slug)).toStrictEqual(SHOWCASED_SLUGS)
  })

  it("opens the account lessons for a signed-in customer", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    const [walkthrough] = await showcase()

    expect(walkthrough?.lessons.map(({ locked, slug }) => [slug, locked])).toStrictEqual([
      ["boundaries", false],
      ["sessions", false],
      ["billing", true],
      ["coverage", true],
    ])
  })

  it("opens every lesson for a learner with course access", async () => {
    signInAs({ id: USERS.ENTITLED, role: AUTH.ROLE.CUSTOMER })

    const [walkthrough] = await showcase()

    expect(walkthrough?.lessons.map(({ locked, slug }) => [slug, locked])).toStrictEqual([
      ["boundaries", false],
      ["sessions", false],
      ["billing", false],
      ["coverage", false],
    ])
  })

  it("returns no course when nothing is published", async () => {
    await db.delete(course)

    await expect(showcase()).resolves.toStrictEqual([])
  })
})

describe("getCourseShowcase without recordings", () => {
  it("counts a free lesson only once it is ready to watch", async () => {
    await db.update(lesson).set({ videoId: null }).where(eq(lesson.id, LESSON_IDS.PREVIEW))

    const [walkthrough] = await showcase()

    expect(walkthrough).toMatchObject({ previewCount: 0, recordedCount: 2 })
  })

  it("marks the lessons without a recording, counts text lessons as ready and leaves both out of the length", async () => {
    await makeTextLesson(LESSON_IDS.PREVIEW)
    await db.update(lesson).set({ videoId: null }).where(eq(lesson.id, LESSON_IDS.ACCOUNT))

    const [walkthrough] = await showcase()

    expect(walkthrough).toMatchObject({ durationMs: 125_000, lessonCount: 4, recordedCount: 2 })
    expect(walkthrough?.lessons.map(({ durationMs, format, recording, slug }) => [slug, format, recording, durationMs])).toStrictEqual([
      ["boundaries", LESSON.FORMAT.TEXT, false, null],
      ["sessions", LESSON.FORMAT.VIDEO, true, null],
      ["billing", LESSON.FORMAT.VIDEO, false, 125_000],
      ["coverage", LESSON.FORMAT.VIDEO, true, null],
    ])
  })
})
