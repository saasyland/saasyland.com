import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { ORGANIZATION, WEBSITE_ID } from "~/src/modules/_core/constants/seo"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import {
  COURSE_ICON,
  COURSE_KIND,
  COURSE_LEVEL,
  COURSE_MODE,
  COURSE_OFFER_CATEGORY,
  COURSE_STATUS,
} from "~/src/modules/course/course.constants"
import { COURSE_COVER_STORED_TYPES } from "~/src/modules/course/course.cover"
import type { Course } from "~/src/modules/course/course.types"
import {
  catalogueStructuredData,
  courseFormValues,
  courseLessons,
  courseShareImage,
  courseStructuredData,
  findEditorLesson,
  isAvailable,
  isFreePreview,
  isOpenToVisitors,
  isPlayable,
  lessonFormValues,
  lessonNumber,
  lessonPath,
  lessonStructuredData,
  lessonTotals,
  locateLesson,
  nextLessonToWatch,
} from "~/src/modules/course/course.utils"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"

vi.mock(import("~/src/modules/lesson/lesson.access"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const lesson = ({
  overrides = {},
  slug,
}: {
  readonly overrides?: Partial<Course["pageLesson"]>
  readonly slug: string
}): Course["pageLesson"] => ({
  access: LESSON_ACCESS.PREVIEW,
  captioned: false,
  chapterId: "chapter",
  completed: false,
  durationMs: 1000,
  format: LESSON_FORMAT.VIDEO,
  id: slug,
  locked: false,
  positionMs: 0,
  recording: false,
  slug,
  summary: "",
  title: slug,
  ...overrides,
})

describe("course utils", () => {
  it("flattens chapters in order", () => {
    const page = {
      chapters: [
        { id: "one", lessons: [lesson({ slug: "a" }), lesson({ slug: "b" })], summary: "", title: "One" },
        { id: "two", lessons: [lesson({ slug: "c" })], summary: "", title: "Two" },
      ],
    } satisfies Pick<Course["page"], "chapters">

    expect(
      courseLessons({
        ...page,
        course: {
          cover: null,
          icon: COURSE_ICON.BOOK_OPEN,
          id: "c",
          kind: COURSE_KIND.COURSE,
          level: COURSE_LEVEL.BEGINNER,
          materials: 0,
          outcomes: [],
          prerequisites: [],
          slug: "c",
          summary: "",
          title: "",
        },
        viewer: { mustConfirmEmail: false, signedIn: false },
      }).map(({ slug }) => slug),
    ).toStrictEqual(["a", "b", "c"])
  })

  it("continues with the first unlocked lesson that is not completed", () => {
    expect(
      nextLessonToWatch([
        lesson({ overrides: { completed: true }, slug: "a" }),
        lesson({ overrides: { locked: true }, slug: "b" }),
        lesson({ slug: "c" }),
      ])?.slug,
    ).toBe("c")
  })

  it("restarts from the first unlocked lesson when every one is completed", () => {
    expect(
      nextLessonToWatch([lesson({ overrides: { locked: true }, slug: "a" }), lesson({ overrides: { completed: true }, slug: "b" })])?.slug,
    ).toBe("b")
  })

  it("skips lessons that are being recorded", () => {
    expect(nextLessonToWatch([lesson({ overrides: { durationMs: null, recording: true }, slug: "a" }), lesson({ slug: "b" })])?.slug).toBe(
      "b",
    )
    expect(nextLessonToWatch([lesson({ overrides: { durationMs: null, recording: true }, slug: "a" })])).toBeUndefined()
  })

  it("offers a text lesson as the next one to take", () => {
    const text = lesson({ overrides: { durationMs: null, format: LESSON_FORMAT.TEXT }, slug: "a" })

    expect(nextLessonToWatch([lesson({ overrides: { locked: true }, slug: "b" }), text])?.slug).toBe("a")
  })

  it("plays only an open video lesson that is not being recorded", () => {
    const text = lesson({ overrides: { durationMs: null, format: LESSON_FORMAT.TEXT }, slug: "a" })

    expect(isAvailable(text)).toBe(true)
    expect(isPlayable(text)).toBe(false)
    expect(isPlayable(lesson({ slug: "b" }))).toBe(true)
    expect(isPlayable(lesson({ overrides: { locked: true }, slug: "c" }))).toBe(false)
    expect(isPlayable(lesson({ overrides: { durationMs: null, recording: true }, slug: "d" }))).toBe(false)
  })

  it("has nothing to watch when every lesson is locked", () => {
    expect(nextLessonToWatch([lesson({ overrides: { locked: true }, slug: "a" })])).toBeUndefined()
  })

  it("numbers a lesson by its place in the course, counting from one", () => {
    const lessons = [lesson({ slug: "a" }), lesson({ slug: "b" }), lesson({ slug: "c" })]

    expect(lessons.map(({ slug }) => lessonNumber({ lessons, slug }))).toStrictEqual([1, 2, 3])
  })

  it("finds a lesson with its neighbours", () => {
    const first = lesson({ slug: "a" })
    const middle = lesson({ slug: "b" })
    const last = lesson({ slug: "c" })
    const lessons = [first, middle, last]

    expect(locateLesson({ lessons, slug: "b" })).toStrictEqual({ lesson: middle, next: last, previous: first })
    expect(locateLesson({ lessons, slug: "a" })).toStrictEqual({ lesson: first, next: middle, previous: undefined })
    expect(locateLesson({ lessons, slug: "missing" }).lesson).toBeUndefined()
  })
})

const UPDATED_AT = new Date("2026-11-01T12:00:00Z")

const COURSE_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c0c0"
const COVER_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c0e1"
const COVER = `covers/${COURSE_ID}/${COVER_ID}.webp`

const editorLesson = (id: string): Course["editorLesson"] => ({
  access: LESSON_ACCESS.PAID,
  attachments: [],
  chapterId: "chapter",
  description: {},
  format: LESSON_FORMAT.VIDEO,
  id,
  keyMoments: [],
  position: 1,
  slug: id,
  status: LESSON_STATUS.DRAFT,
  summary: { "en-US": id },
  title: { "en-US": id },
  video: null,
})

describe("findEditorLesson", () => {
  it("finds a lesson of the course in any chapter", () => {
    const editor: Course["editor"] = {
      chapters: [
        { id: "one", lessons: [editorLesson("a")], position: 1, summary: {}, title: { "en-US": "One" } },
        { id: "two", lessons: [editorLesson("b")], position: 2, summary: {}, title: { "en-US": "Two" } },
      ],
      course: {
        cover: null,
        createdAt: UPDATED_AT,
        icon: COURSE_ICON.ROCKET,
        id: "course",
        kind: COURSE_KIND.COURSE,
        level: COURSE_LEVEL.BEGINNER,
        outcomes: {},
        position: 1,
        prerequisites: {},
        slug: "course",
        status: COURSE_STATUS.DRAFT,
        summary: { "en-US": "Course" },
        title: { "en-US": "Course" },
        updatedAt: UPDATED_AT,
      },
    }

    expect(findEditorLesson({ editor, lessonId: "b" })?.id).toBe("b")
    expect(findEditorLesson({ editor, lessonId: "missing" })).toBeUndefined()
  })
})

describe("form values", () => {
  it("gives each outcome and prerequisite of a course an id by its place in its locale's list", () => {
    const course: Course["select"] = {
      cover: null,
      createdAt: UPDATED_AT,
      icon: COURSE_ICON.ROCKET,
      id: "course",
      kind: COURSE_KIND.COURSE,
      level: COURSE_LEVEL.BEGINNER,
      outcomes: { "en-US": ["Ship it", "Deploy"], "pl-PL": ["Wdróż"] },
      position: 1,
      prerequisites: { "en-US": ["Bun"] },
      slug: "course",
      status: COURSE_STATUS.DRAFT,
      summary: { "en-US": "Course" },
      title: { "en-US": "Course" },
      updatedAt: UPDATED_AT,
    }

    expect(courseFormValues(course)).toStrictEqual({
      icon: COURSE_ICON.ROCKET,
      kind: COURSE_KIND.COURSE,
      level: COURSE_LEVEL.BEGINNER,
      outcomes: {
        "en-US": [
          { id: "0", text: "Ship it" },
          { id: "1", text: "Deploy" },
        ],
        "pl-PL": [{ id: "0", text: "Wdróż" }],
      },
      prerequisites: { "en-US": [{ id: "0", text: "Bun" }] },
      slug: "course",
      status: COURSE_STATUS.DRAFT,
      summary: { "en-US": "Course" },
      title: { "en-US": "Course" },
    })
  })

  it("writes each key moment of a lesson as a clock time with an id by its place", () => {
    const install = { "en-US": "Install" }
    const deploy = { "en-US": "Deploy" }
    const setup: Course["editorLesson"] = {
      ...editorLesson("setup"),
      keyMoments: [
        { label: install, seconds: 75 },
        { label: deploy, seconds: 3725 },
      ],
    }

    expect(lessonFormValues(setup)).toStrictEqual({
      access: LESSON_ACCESS.PAID,
      description: {},
      keyMoments: [
        { at: "1:15", id: "0", label: install },
        { at: "1:02:05", id: "1", label: deploy },
      ],
      slug: "setup",
      status: LESSON_STATUS.DRAFT,
      summary: { "en-US": "setup" },
      title: { "en-US": "setup" },
    })
  })
})

describe("courseShareImage", () => {
  it("shares the full-size cover with its type, size and the course title", () => {
    expect(courseShareImage({ cover: COVER, title: "The walkthrough" })).toStrictEqual({
      alt: "The walkthrough",
      height: 900,
      path: `/media/${COVER}`,
      type: COURSE_COVER_STORED_TYPES.webp,
      width: 1600,
    })
  })

  it("leaves the site card to a course without a cover it can describe", () => {
    expect(courseShareImage({ cover: null, title: "The walkthrough" })).toBeUndefined()
    expect(courseShareImage({ cover: `covers/${COURSE_ID}/${COVER_ID}.gif`, title: "The walkthrough" })).toBeUndefined()
  })
})

describe("isFreePreview", () => {
  it("counts as a free preview only a preview lesson that is not being recorded", () => {
    expect(isFreePreview(lesson({ slug: "a" }))).toBe(true)
    expect(isFreePreview(lesson({ overrides: { recording: true }, slug: "b" }))).toBe(false)
    expect(isFreePreview(lesson({ overrides: { access: LESSON_ACCESS.ACCOUNT }, slug: "c" }))).toBe(false)
  })
})

describe("lessonTotals", () => {
  it("adds up the lengths and counts the lessons, the recorded ones and the free previews", () => {
    const lessons = [
      lesson({ overrides: { durationMs: MILLISECONDS_PER_MINUTE }, slug: "a" }),
      lesson({ overrides: { access: LESSON_ACCESS.PAID, durationMs: 30_000 }, slug: "b" }),
      lesson({ overrides: { durationMs: null, recording: true }, slug: "c" }),
    ]

    expect(lessonTotals(lessons)).toStrictEqual({ durationMs: 90_000, lessons: 3, previews: 1, recorded: 2 })
  })

  it("counts nothing in a course without lessons", () => {
    expect(lessonTotals([])).toStrictEqual({ durationMs: 0, lessons: 0, previews: 0, recorded: 0 })
  })
})

describe("isOpenToVisitors", () => {
  it("opens to every visitor only a free preview that is not being recorded", () => {
    expect(isOpenToVisitors(lesson({ slug: "a" }))).toBe(true)
    expect(isOpenToVisitors(lesson({ overrides: { recording: true }, slug: "b" }))).toBe(false)
    expect(isOpenToVisitors(lesson({ overrides: { access: LESSON_ACCESS.ACCOUNT }, slug: "c" }))).toBe(false)
    expect(isOpenToVisitors(lesson({ overrides: { access: LESSON_ACCESS.PAID }, slug: "d" }))).toBe(false)
  })
})

const coursePage = ({
  lessons,
  overrides = {},
}: {
  readonly lessons: readonly Course["pageLesson"][]
  readonly overrides?: Partial<Course["page"]["course"]>
}): Course["page"] => ({
  chapters: [{ id: "one", lessons: [...lessons], summary: "", title: "One" }],
  course: {
    cover: null,
    icon: COURSE_ICON.BOOK_OPEN,
    id: COURSE_ID,
    kind: COURSE_KIND.COURSE,
    level: COURSE_LEVEL.BEGINNER,
    materials: 0,
    outcomes: [],
    prerequisites: [],
    slug: "the-walkthrough",
    summary: "How it works.",
    title: "The walkthrough",
    ...overrides,
  },
  viewer: { mustConfirmEmail: false, signedIn: false },
})

const readGraph = (page: Course["page"]): unknown[] => {
  const data = courseStructuredData({ catalogue: "Kursy", level: "Początkujący", locale: "pl-PL", page })

  return zod.object({ "@graph": zod.array(zod.unknown()) }).parse(data)["@graph"]
}

const readCourse = (page: Course["page"]): unknown => {
  const [course] = readGraph(page)

  return course
}

describe("courseStructuredData", () => {
  it("describes a course with free and paid lessons, its cover, what it teaches and its length in its language", () => {
    const page = coursePage({
      lessons: [
        lesson({ overrides: { durationMs: MILLISECONDS_PER_MINUTE }, slug: "a" }),
        lesson({ overrides: { access: LESSON_ACCESS.PAID, durationMs: 90_001 }, slug: "b" }),
      ],
      overrides: {
        cover: COVER,
        outcomes: ["Follow a request"],
        prerequisites: ["Node"],
      },
    })
    const url = `${APP_URL}/pl-PL/courses/the-walkthrough`

    expect(readCourse(page)).toStrictEqual({
      "@id": `${url}#course`,
      "@type": "Course",
      coursePrerequisites: ["Node"],
      description: "How it works.",
      educationalLevel: "Początkujący",
      hasCourseInstance: [{ "@type": "CourseInstance", courseMode: COURSE_MODE.ONLINE, courseWorkload: "PT3M" }],
      image: `${APP_URL}/media/${COVER}`,
      inLanguage: "pl-PL",
      isAccessibleForFree: false,
      name: "The walkthrough",
      offers: [
        { "@type": "Offer", category: COURSE_OFFER_CATEGORY.PARTIALLY_FREE, price: 100, priceCurrency: CURRENCY_FORMAT.currency, url },
      ],
      provider: ORGANIZATION,
      teaches: ["Follow a request"],
      url,
    })
  })

  it("offers a course whose lessons need no licence for free, without a workload while every lesson is being recorded", () => {
    const page = coursePage({
      lessons: [
        lesson({ overrides: { durationMs: null, recording: true }, slug: "a" }),
        lesson({ overrides: { access: LESSON_ACCESS.ACCOUNT, durationMs: null, recording: true }, slug: "b" }),
      ],
    })

    expect(readCourse(page)).toMatchObject({
      hasCourseInstance: [{ "@type": "CourseInstance", courseMode: COURSE_MODE.ONLINE }],
      isAccessibleForFree: true,
      offers: [{ category: COURSE_OFFER_CATEGORY.FREE, price: 0 }],
    })
    expect(readCourse(page)).not.toHaveProperty("image")
    expect(readCourse(page)).not.toHaveProperty("teaches")
  })

  it("leads its breadcrumb from the home page through the catalogue to the course, in its language", () => {
    const [, breadcrumb] = readGraph(coursePage({ lessons: [lesson({ slug: "a" })] }))

    expect(breadcrumb).toStrictEqual({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/courses`, name: "Kursy", position: 2 },
        { "@type": "ListItem", item: `${APP_URL}/pl-PL/courses/the-walkthrough`, name: "The walkthrough", position: 3 },
      ],
    })
  })

  it("offers a course whose only free lessons are being recorded as paid", () => {
    const page = coursePage({
      lessons: [
        lesson({ overrides: { durationMs: null, recording: true }, slug: "a" }),
        lesson({ overrides: { access: LESSON_ACCESS.PAID }, slug: "b" }),
      ],
    })

    expect(readCourse(page)).toMatchObject({
      isAccessibleForFree: false,
      offers: [{ category: COURSE_OFFER_CATEGORY.PAID, price: 100 }],
    })
  })

  it("offers a course of paid lessons at the price of each course access", () => {
    const page = coursePage({ lessons: [lesson({ overrides: { access: LESSON_ACCESS.PAID }, slug: "a" })] })

    expect(readCourse(page)).toMatchObject({
      offers: [{ category: COURSE_OFFER_CATEGORY.PAID, price: 100 }],
    })
  })
})

describe("catalogueStructuredData", () => {
  it("describes the catalogue as a collection page whose main entity lists the courses in order, with its breadcrumb, in its language", () => {
    const data = catalogueStructuredData({
      breadcrumb: "Kurse",
      courses: [{ slug: "a" }, { slug: "b" }],
      description: "Alle Kurse.",
      locale: "de-DE",
      title: "Kurse und Tutorials",
    })
    const url = `${APP_URL}/de-DE/courses`

    expect(data).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@id": url,
          "@type": "CollectionPage",
          description: "Alle Kurse.",
          inLanguage: "de-DE",
          isPartOf: { "@id": WEBSITE_ID },
          mainEntity: { "@id": `${url}#courses` },
          name: "Kurse und Tutorials",
          url,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", item: `${APP_URL}/de-DE`, name: APP_NAME, position: 1 },
            { "@type": "ListItem", item: url, name: "Kurse", position: 2 },
          ],
        },
        {
          "@id": `${url}#courses`,
          "@type": "ItemList",
          itemListElement: [
            { "@type": "ListItem", position: 1, url: `${APP_URL}/de-DE/courses/a` },
            { "@type": "ListItem", position: 2, url: `${APP_URL}/de-DE/courses/b` },
          ],
        },
      ],
    })
  })
})

describe("lessonStructuredData", () => {
  it("describes a lesson as a web page whose breadcrumb leads through the catalogue and its course, in its language", () => {
    const data = lessonStructuredData({
      catalogue: "Kursy",
      course: { slug: "the-walkthrough", title: "The walkthrough" },
      lesson: { slug: "module-boundaries", summary: "Where each module ends.", title: "Module boundaries" },
      locale: "pl-PL",
    })
    const course = `${APP_URL}/pl-PL/courses/the-walkthrough`
    const url = `${course}/module-boundaries`

    expect(lessonPath({ course: "the-walkthrough", lesson: "module-boundaries" })).toBe("/courses/the-walkthrough/module-boundaries")
    expect(data).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@id": url,
          "@type": "WebPage",
          description: "Where each module ends.",
          inLanguage: "pl-PL",
          isPartOf: { "@id": WEBSITE_ID },
          name: "Module boundaries · The walkthrough",
          url,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
            { "@type": "ListItem", item: `${APP_URL}/pl-PL/courses`, name: "Kursy", position: 2 },
            { "@type": "ListItem", item: course, name: "The walkthrough", position: 3 },
            { "@type": "ListItem", item: url, name: "Module boundaries", position: 4 },
          ],
        },
      ],
    })
  })
})
