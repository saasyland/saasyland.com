import { isNotFound } from "@tanstack/react-router"
import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { chapter } from "~/src/modules/chapter/chapter.schema"
import {
  IDS,
  LESSON_IDS,
  USERS,
  makeTextLesson,
  recordProgress,
  seedCatalogue,
  takeVideoOff,
} from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut, visitAs } from "~/src/lib/testing/lib/session"

vi.mock(import("~/src/modules/lesson/lesson.server"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const lockedBySlug = async () => {
  const page = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: "the-walkthrough" }))

  return Object.fromEntries(page.chapters.flatMap(({ lessons }) => lessons).map(({ locked, slug }) => [slug, locked]))
}

beforeEach(async () => {
  await seedCatalogue()
})

describe("getCatalogue", () => {
  it("lists published courses in order with their size, free lessons and paid lessons", async () => {
    signOut()

    const catalogue = await executeQuery(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

    expect(catalogue.viewer).toStrictEqual({ mustConfirmEmail: false, signedIn: false, unlocked: false })
    expect(catalogue.courses).toStrictEqual([
      {
        completed: 0,
        cover: null,
        durationMs: 375_000,
        icon: COURSE.ICON.BOOK_OPEN,
        id: IDS.COURSE,
        kind: COURSE.KIND.COURSE,
        lessons: 4,
        level: COURSE.LEVEL.BEGINNER,
        paid: 1,
        previews: 1,
        recorded: 3,
        slug: "the-walkthrough",
        summary: "How it works.",
        title: "The walkthrough",
      },
      {
        completed: 0,
        cover: null,
        durationMs: 0,
        icon: COURSE.ICON.BOOK_OPEN,
        id: IDS.TUTORIAL,
        kind: COURSE.KIND.TUTORIAL,
        lessons: 0,
        level: COURSE.LEVEL.BEGINNER,
        paid: 0,
        previews: 0,
        recorded: 0,
        slug: "one-off",
        summary: "A short one.",
        title: "One-off tutorial",
      },
    ])
  })

  it("counts a free or a paid lesson only once it is ready to watch", async () => {
    signOut()
    await takeVideoOff(LESSON_IDS.PREVIEW)
    await takeVideoOff(LESSON_IDS.PAID)

    const {
      courses: [walkthrough],
    } = await executeQuery(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

    expect(walkthrough).toMatchObject({ lessons: 4, paid: 0, previews: 0, recorded: 1 })
  })

  it("counts a text lesson as ready and leaves it out of the length", async () => {
    signOut()
    await makeTextLesson(LESSON_IDS.PREVIEW)

    const {
      courses: [walkthrough],
    } = await executeQuery(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

    expect(walkthrough).toMatchObject({ durationMs: 250_000, lessons: 4, previews: 1, recorded: 3 })
  })

  it("counts the lessons the viewer has completed and says that course access opens the paid ones", async () => {
    signInAs({ id: USERS.ENTITLED })
    await recordProgress({ completedAt: new Date(), lessonId: LESSON_IDS.PREVIEW, positionMs: 0, userId: USERS.ENTITLED })
    await recordProgress({ lessonId: LESSON_IDS.ACCOUNT, positionMs: 1000, userId: USERS.ENTITLED })

    const { courses, viewer } = await executeQuery(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

    expect(viewer).toStrictEqual({ mustConfirmEmail: false, signedIn: true, unlocked: true })
    expect(courses.map(({ completed, slug }) => [slug, completed])).toStrictEqual([
      ["the-walkthrough", 1],
      ["one-off", 0],
    ])
  })

  it("localizes titles and falls back to English", async () => {
    signOut()

    const { courses } = await executeQuery(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL }))

    expect(courses.map(({ summary, title }) => [title, summary])).toStrictEqual([
      ["Przewodnik", "Jak to działa."],
      ["One-off tutorial", "A short one."],
    ])
  })
})

describe("getCourse", () => {
  it("returns chapters in order with published lessons only", async () => {
    signOut()

    const page = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL, slug: "the-walkthrough" }))

    expect(page.course).toStrictEqual({
      cover: null,
      icon: COURSE.ICON.BOOK_OPEN,
      id: IDS.COURSE,
      kind: COURSE.KIND.COURSE,
      level: COURSE.LEVEL.BEGINNER,
      materials: 0,
      outcomes: [],
      prerequisites: [],
      slug: "the-walkthrough",
      summary: "Jak to działa.",
      title: "Przewodnik",
    })
    expect(page.chapters.map(({ lessons, title }) => [title, lessons.map(({ slug }) => slug)])).toStrictEqual([
      ["Pierwszy", ["boundaries", "sessions"]],
      ["Second", ["billing", "coverage"]],
    ])
    expect(page.chapters[0]?.lessons[0]).toMatchObject({ captioned: true, durationMs: 125_000, recording: false, title: "Granice" })
    expect(page.chapters[1]?.lessons[1]).toMatchObject({ captioned: false, durationMs: null, recording: true })
    expect(page.viewer).toStrictEqual({ mustConfirmEmail: false, signedIn: false })
  })

  it("returns the course's level, icon, outcomes, prerequisites and chapter summaries in the visitor's language", async () => {
    signOut()
    await db
      .update(course)
      .set({
        icon: COURSE.ICON.ROCKET,
        level: COURSE.LEVEL.ADVANCED,
        outcomes: { [I18N.SUPPORTED_LOCALE.EN_US]: ["Ship it", "Sell it"], [I18N.SUPPORTED_LOCALE.PL_PL]: ["Wdróż"] },
        prerequisites: { [I18N.SUPPORTED_LOCALE.EN_US]: ["TypeScript"] },
      })
      .where(eq(course.id, IDS.COURSE))
    await db
      .update(chapter)
      .set({ summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "The basics.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Podstawy." } })
      .where(eq(chapter.id, IDS.CHAPTER_ONE))

    const page = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.PL_PL, slug: "the-walkthrough" }))

    expect(page.course).toMatchObject({
      icon: COURSE.ICON.ROCKET,
      level: COURSE.LEVEL.ADVANCED,
      outcomes: ["Wdróż"],
      prerequisites: ["TypeScript"],
    })
    expect(page.chapters.map(({ summary }) => summary)).toStrictEqual(["Podstawy.", ""])
  })

  it("lists a lesson without a video as being recorded and a text lesson as ready, both with no length", async () => {
    signOut()
    await takeVideoOff(LESSON_IDS.PREVIEW)
    await makeTextLesson(LESSON_IDS.ACCOUNT)

    const page = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: "the-walkthrough" }))

    expect(page.chapters[0]?.lessons).toMatchObject([
      { durationMs: null, format: LESSON.FORMAT.VIDEO, locked: false, recording: true, slug: "boundaries" },
      { durationMs: null, format: LESSON.FORMAT.TEXT, recording: false, slug: "sessions" },
    ])
  })

  it.each([
    { expected: { billing: true, boundaries: false, coverage: true, sessions: true }, name: "a visitor", visit: signOut },
    {
      expected: { billing: true, boundaries: false, coverage: true, sessions: false },
      name: "an account without course access",
      visit: visitAs({ id: USERS.VISITOR }),
    },
    {
      expected: { billing: false, boundaries: false, coverage: false, sessions: false },
      name: "an account an area grants course access",
      visit: visitAs({ id: USERS.ENTITLED }),
    },
  ])("locks lessons for $name", async ({ expected, visit }) => {
    visit()

    await expect(lockedBySlug()).resolves.toStrictEqual(expected)
  })

  it("unlocks everything for staff", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    expect(Object.values(await lockedBySlug())).toStrictEqual([false, false, false, false])
  })

  it("returns the viewer's own progress", async () => {
    signInAs({ id: USERS.ENTITLED })
    await recordProgress({ completedAt: new Date(), lessonId: LESSON_IDS.PREVIEW, positionMs: 0, userId: USERS.ENTITLED })
    await recordProgress({ lessonId: LESSON_IDS.ACCOUNT, positionMs: 42_000, userId: USERS.ENTITLED })
    await recordProgress({ completedAt: new Date(), lessonId: LESSON_IDS.PAID, positionMs: 0, userId: USERS.VISITOR })

    const page = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: "the-walkthrough" }))
    const lessons = page.chapters.flatMap((entry) => entry.lessons)

    expect(lessons.map(({ completed, positionMs, slug }) => [slug, completed, positionMs])).toStrictEqual([
      ["boundaries", true, 0],
      ["sessions", false, 42_000],
      ["billing", false, 0],
      ["coverage", false, 0],
    ])
    expect(page.viewer).toStrictEqual({ mustConfirmEmail: false, signedIn: true })
  })

  it.each(["unreleased", "missing"])("reports %s as not found", async (slug) => {
    signOut()

    await expect(executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug }))).rejects.toSatisfy(isNotFound)
  })

  it("lists a course without chapters and a chapter without published lessons", async () => {
    signOut()

    const empty = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: "one-off" }))
    await db
      .insert(chapter)
      .values({ courseId: IDS.TUTORIAL, id: "01960000-0000-7000-8000-00000000c199", title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Soon" } })
    const upcoming = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: "one-off" }))

    expect(empty.chapters).toStrictEqual([])
    expect(upcoming.chapters).toStrictEqual([{ id: "01960000-0000-7000-8000-00000000c199", lessons: [], summary: "", title: "Soon" }])
  })
})
