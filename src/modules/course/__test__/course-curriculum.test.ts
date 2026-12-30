import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { COURSE } from "~/src/modules/course/course.constants"
import { lessonPageTitle } from "~/src/modules/course/course.seo"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { readJson } from "~/src/lib/programs/read-json"
import { buildTitle } from "~/src/lib/seo/seo"

const CURRICULUM = readFileSync(COURSE.CURRICULUM_FILE, "utf8")

const parsed = courseZodSchemas.courseDocument.parse(JSON.parse(CURRICULUM))

const lessons = parsed.courses.flatMap(({ chapters }) => chapters.flatMap((chapter) => chapter.lessons))

const BING_TITLE_LIMIT = 70

const catalogueTitle = (locale: I18n["locale"]): string =>
  readJson({ path: `messages/${locale}/pages.courses.json`, schema: testingZodSchemas.pageMessages }).metadata.title

const pageTitles = (locale: I18n["locale"]): string[] =>
  [
    catalogueTitle(locale),
    ...parsed.courses.flatMap((course) => {
      const courseTitle = course.title[locale] ?? ""

      return [
        courseTitle,
        ...course.chapters.flatMap((chapter) =>
          chapter.lessons.map((lesson) => lessonPageTitle({ course: courseTitle, lesson: lesson.title[locale] ?? "" })),
        ),
      ]
    }),
  ].map((title) => buildTitle({ locale, title }))

const texts = parsed.courses.flatMap((course) => [
  course.title,
  course.summary,
  ...course.chapters.flatMap((chapter) => [chapter.title, ...chapter.lessons.flatMap((lesson) => [lesson.title, lesson.summary])]),
])

describe("the curriculum file", () => {
  it("is a course file the import accepts", () => {
    expect(courseZodSchemas.importCourses.parse({ document: CURRICULUM, dryRun: true, removeMissing: false }).document).toBe(CURRICULUM)
    expect(CURRICULUM.length).toBeLessThan(COURSE.DOCUMENT_MAX_LENGTH)
  })

  it("publishes every course and lesson, each on no video until its recording exists", () => {
    expect(parsed.courses.map(({ status }) => status)).toStrictEqual(parsed.courses.map(() => COURSE.STATUS.PUBLISHED))
    expect(lessons.filter(({ status }) => status !== LESSON.STATUS.PUBLISHED)).toStrictEqual([])
    expect(lessons.filter(({ videoId }) => typeof videoId === "string")).toStrictEqual([])
  })

  it("has every title, summary, outcome and prerequisite in every locale", () => {
    for (const text of texts) {
      expect(Object.keys(text).toSorted(codeUnitOrder)).toStrictEqual(I18N.SUPPORTED_LOCALES.toSorted(codeUnitOrder))
    }

    for (const course of parsed.courses) {
      for (const list of [course.outcomes, course.prerequisites]) {
        const lengths = I18N.SUPPORTED_LOCALES.map((locale) => list[locale]?.length)

        expect(lengths).toStrictEqual(I18N.SUPPORTED_LOCALES.map(() => list[I18N.DEFAULT_LOCALE]?.length))
      }
    }
  })

  it("titles the catalogue, every course page and every lesson page in at most 70 characters in every locale, with the lesson's name", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      expect(pageTitles(locale).filter((title) => title.length > BING_TITLE_LIMIT)).toStrictEqual([])
    }

    expect(lessonPageTitle({ course: "The code walkthrough", lesson: "Middleware: authorized, withRequest, withRateLimit" })).toBe(
      "Middleware: authorized, withRequest, withRateLimit",
    )
    expect(lessonPageTitle({ course: "The code walkthrough", lesson: "Tests" })).toBe("Tests · The code walkthrough")
  })
})
