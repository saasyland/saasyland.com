import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { SEO } from "~/src/modules/_core/constants/seo"
import { TIME } from "~/src/modules/_core/constants/time"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { COURSE } from "~/src/modules/course/course.constants"
import { catalogueStructuredData, courseShareImage, courseStructuredData, lessonStructuredData } from "~/src/modules/course/course.seo"
import type { Course } from "~/src/modules/course/course.types"
import { lessonPath } from "~/src/modules/course/course.utils"
import { pageLesson } from "~/src/modules/lesson/__test__/fixtures/page-lesson"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { LICENSE } from "~/src/modules/license/license.constants"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"

const COURSE_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c0c0"
const COVER_ID = "0195a2b4-6c8d-7e9f-8a0b-00000000c0e1"
const COVER = `covers/${COURSE_ID}/${COVER_ID}.webp`

describe(courseShareImage, () => {
  it("shares the full-size cover with its type, size and the course title", () => {
    expect(courseShareImage({ cover: COVER, title: "The walkthrough" })).toStrictEqual({
      alt: "The walkthrough",
      height: 900,
      path: `/media/${COVER}`,
      type: COURSE.COVER.STORED_TYPES.webp,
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
    icon: COURSE.ICON.BOOK_OPEN,
    id: COURSE_ID,
    kind: COURSE.KIND.COURSE,
    level: COURSE.LEVEL.BEGINNER,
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
  const data = courseStructuredData({ catalogue: "Kursy", level: "Początkujący", locale: I18N.SUPPORTED_LOCALE.PL_PL, page })

  return testingZodSchemas.structuredDataGraph.parse(data)["@graph"]
}

const readCourse = (page: Course["page"]): unknown => readGraph(page)[0]

describe(courseStructuredData, () => {
  it("describes a course with free and paid lessons, its cover, what it teaches and its length in its language", () => {
    const page = coursePage({
      lessons: [
        pageLesson({ overrides: { durationMs: TIME.MILLISECONDS_PER_MINUTE }, slug: "a" }),
        pageLesson({ overrides: { access: LESSON.ACCESS.PAID, durationMs: 90_001 }, slug: "b" }),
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
      hasCourseInstance: [{ "@type": "CourseInstance", courseMode: COURSE.MODE.ONLINE, courseWorkload: "PT3M" }],
      image: `${APP_URL}/media/${COVER}`,
      inLanguage: I18N.SUPPORTED_LOCALE.PL_PL,
      isAccessibleForFree: false,
      name: "The walkthrough",
      offers: [
        {
          "@type": "Offer",
          category: COURSE.OFFER_CATEGORY.PARTIALLY_FREE,
          price: PRICING.TIER_PRICES[LICENSE.OFFERED_COURSE_TIER],
          priceCurrency: DEFAULT_CURRENCY.CODE,
          url,
        },
      ],
      provider: SEO.ORGANIZATION,
      teaches: ["Follow a request"],
      url,
    })
  })

  it("offers a course whose lessons need no licence for free, without a workload while every lesson is being recorded", () => {
    const page = coursePage({
      lessons: [
        pageLesson({ overrides: { durationMs: null, recording: true }, slug: "a" }),
        pageLesson({ overrides: { access: LESSON.ACCESS.ACCOUNT, durationMs: null, recording: true }, slug: "b" }),
      ],
    })

    expect(readCourse(page)).toMatchObject({
      hasCourseInstance: [{ "@type": "CourseInstance", courseMode: COURSE.MODE.ONLINE }],
      isAccessibleForFree: true,
      offers: [{ category: COURSE.OFFER_CATEGORY.FREE, price: 0 }],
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
        pageLesson({ overrides: { access: LESSON.ACCESS.PAID }, slug: "b" }),
      ],
    })

    expect(readCourse(page)).toMatchObject({
      isAccessibleForFree: false,
      offers: [{ category: COURSE.OFFER_CATEGORY.PAID, price: PRICING.TIER_PRICES[LICENSE.OFFERED_COURSE_TIER] }],
    })
  })

  it("offers a course of paid lessons at the price of the licence that unlocks them", () => {
    const page = coursePage({ lessons: [pageLesson({ overrides: { access: LESSON.ACCESS.PAID }, slug: "a" })] })

    expect(readCourse(page)).toMatchObject({
      offers: [{ category: COURSE.OFFER_CATEGORY.PAID, price: PRICING.TIER_PRICES[LICENSE.OFFERED_COURSE_TIER] }],
    })
  })
})

describe(catalogueStructuredData, () => {
  it("describes the catalogue as a collection page whose main entity lists the courses in order, with its breadcrumb, in its language", () => {
    const data = catalogueStructuredData({
      breadcrumb: "Kurse",
      courses: [{ slug: "a" }, { slug: "b" }],
      description: "Alle Kurse.",
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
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
          inLanguage: I18N.SUPPORTED_LOCALE.DE_DE,
          isPartOf: { "@id": SEO.NODE_ID.WEBSITE },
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

describe(lessonStructuredData, () => {
  it("describes a lesson as a web page whose breadcrumb leads through the catalogue and its course, in its language", () => {
    const data = lessonStructuredData({
      catalogue: "Kursy",
      course: { slug: "the-walkthrough", title: "The walkthrough" },
      lesson: { slug: "module-boundaries", summary: "Where each module ends.", title: "Module boundaries" },
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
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
          inLanguage: I18N.SUPPORTED_LOCALE.PL_PL,
          isPartOf: { "@id": SEO.NODE_ID.WEBSITE },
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
