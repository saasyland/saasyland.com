import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { ORGANIZATION, WEBSITE_ID } from "~/src/modules/_core/constants/seo"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import {
  COURSE_COVER_STORED_TYPES,
  COURSE_ICON,
  COURSE_KIND,
  COURSE_LEVEL,
  COURSE_MODE,
  COURSE_OFFER_CATEGORY,
} from "~/src/modules/course/course.constants"
import { catalogueStructuredData, courseShareImage, courseStructuredData, lessonStructuredData } from "~/src/modules/course/course.seo"
import type { Course } from "~/src/modules/course/course.types"
import { lessonPath } from "~/src/modules/course/course.utils"
import { pageLesson } from "~/src/modules/lesson/__test__/fixtures/page-lesson"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import { OFFERED_COURSE_TIER } from "~/src/modules/license/license.constants"

import { TIER_PRICES } from "~/src/data/license"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"

const COURSE_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c0c0"
const COVER_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c0e1"
const COVER = `covers/${COURSE_ID}/${COVER_ID}.webp`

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

const readCourse = (page: Course["page"]): unknown => readGraph(page)[0]

describe("courseStructuredData", () => {
  it("describes a course with free and paid lessons, its cover, what it teaches and its length in its language", () => {
    const page = coursePage({
      lessons: [
        pageLesson({ overrides: { durationMs: MILLISECONDS_PER_MINUTE }, slug: "a" }),
        pageLesson({ overrides: { access: LESSON_ACCESS.PAID, durationMs: 90_001 }, slug: "b" }),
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
        {
          "@type": "Offer",
          category: COURSE_OFFER_CATEGORY.PARTIALLY_FREE,
          price: TIER_PRICES[OFFERED_COURSE_TIER],
          priceCurrency: CURRENCY_FORMAT.currency,
          url,
        },
      ],
      provider: ORGANIZATION,
      teaches: ["Follow a request"],
      url,
    })
  })

  it("offers a course whose lessons need no licence for free, without a workload while every lesson is being recorded", () => {
    const page = coursePage({
      lessons: [
        pageLesson({ overrides: { durationMs: null, recording: true }, slug: "a" }),
        pageLesson({ overrides: { access: LESSON_ACCESS.ACCOUNT, durationMs: null, recording: true }, slug: "b" }),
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
    const [, breadcrumb] = readGraph(coursePage({ lessons: [pageLesson({ slug: "a" })] }))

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
        pageLesson({ overrides: { durationMs: null, recording: true }, slug: "a" }),
        pageLesson({ overrides: { access: LESSON_ACCESS.PAID }, slug: "b" }),
      ],
    })

    expect(readCourse(page)).toMatchObject({
      isAccessibleForFree: false,
      offers: [{ category: COURSE_OFFER_CATEGORY.PAID, price: TIER_PRICES[OFFERED_COURSE_TIER] }],
    })
  })

  it("offers a course of paid lessons at the price of the licence that unlocks them", () => {
    const page = coursePage({ lessons: [pageLesson({ overrides: { access: LESSON_ACCESS.PAID }, slug: "a" })] })

    expect(readCourse(page)).toMatchObject({
      offers: [{ category: COURSE_OFFER_CATEGORY.PAID, price: TIER_PRICES[OFFERED_COURSE_TIER] }],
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
