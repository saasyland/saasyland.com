import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { SEO } from "~/src/modules/_core/constants/seo"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Seo } from "~/src/modules/_core/types/seo"
import { COURSE } from "~/src/modules/course/course.constants"
import { COURSE_COVER_FORMATS, courseCoverImage } from "~/src/modules/course/course.cover"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons, coursePath, lessonPath } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lessonTotals } from "~/src/modules/lesson/lesson.utils"
import { LICENSE } from "~/src/modules/license/license.constants"

import { formatOfFile } from "~/src/lib/files/file-format"
import { absoluteUrl, breadcrumbList, buildWebPageStructuredData, fittingTitle, localizedUrl } from "~/src/lib/seo/seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const courseShareImage = ({ cover, title }: Pick<Course["page"]["course"], "cover" | "title">): Seo["shareImage"] | undefined => {
  const file = cover ?? ""
  const format = formatOfFile({ formats: COURSE_COVER_FORMATS, name: file })

  return format && { ...COURSE.COVER.SIZE, alt: title, path: courseCoverImage(file).src, type: format.contentType }
}

export const lessonPageTitle = ({ course, lesson }: { readonly course: string; readonly lesson: string }): string =>
  fittingTitle({ full: `${lesson} · ${course}`, short: lesson })

const offerCategory = (lessons: readonly Course["pageLesson"][]): string => {
  if (lessons.every((lesson) => lesson.access !== LESSON.ACCESS.PAID)) {
    return COURSE.OFFER_CATEGORY.FREE
  }

  const isPartlyOpen = lessons.some((lesson) => lesson.access !== LESSON.ACCESS.PAID && !lesson.recording)

  return isPartlyOpen ? COURSE.OFFER_CATEGORY.PARTIALLY_FREE : COURSE.OFFER_CATEGORY.PAID
}

const courseOffers = ({ category, url }: { readonly category: string; readonly url: string }): Seo["structuredData"][] => {
  const prices = category === COURSE.OFFER_CATEGORY.FREE ? [0] : [PRICING.TIER_PRICES[LICENSE.OFFERED_COURSE_TIER]]

  return prices.map((price) => ({ "@type": "Offer", category, price, priceCurrency: DEFAULT_CURRENCY.CODE, url }))
}

const courseInstance = (lessons: readonly Course["pageLesson"][]): Seo["structuredData"] => {
  const minutes = Math.ceil(lessonTotals(lessons).durationMs / TIME.MILLISECONDS_PER_MINUTE)
  const instance = { "@type": "CourseInstance", courseMode: COURSE.MODE.ONLINE }

  return minutes > 0 ? { ...instance, courseWorkload: `PT${minutes}M` } : instance
}

const optionalList = ({ items, key }: { readonly items: readonly string[]; readonly key: string }): Seo["structuredData"] =>
  items.length === 0 ? {} : { [key]: items }

const courseTrail = ({
  catalogue,
  course,
}: {
  readonly catalogue: string
  readonly course: Pick<Course["page"]["course"], "slug" | "title">
}): Seo["breadcrumb"][] => [
  { name: catalogue, pathname: ROUTES.COURSES.INDEX },
  { name: course.title, pathname: coursePath(course.slug) },
]

export const courseStructuredData = ({
  catalogue,
  level,
  locale,
  page,
}: {
  readonly catalogue: string
  readonly level: string
  readonly locale: I18n["locale"]
  readonly page: Course["page"]
}): Seo["structuredData"] => {
  const lessons = courseLessons(page)
  const pathname = coursePath(page.course.slug)
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })
  const category = offerCategory(lessons)
  const image = courseShareImage(page.course)

  return {
    "@context": SEO.SCHEMA.CONTEXT,
    "@graph": [
      {
        "@id": `${url}#course`,
        "@type": "Course",
        description: page.course.summary,
        educationalLevel: level,
        hasCourseInstance: [courseInstance(lessons)],
        inLanguage: locale,
        isAccessibleForFree: category === COURSE.OFFER_CATEGORY.FREE,
        name: page.course.title,
        offers: courseOffers({ category, url }),
        provider: SEO.ORGANIZATION,
        url,
        ...(image && { image: absoluteUrl({ baseUrl: APP_URL, path: image.path }) }),
        ...optionalList({ items: page.course.outcomes, key: "teaches" }),
        ...optionalList({ items: page.course.prerequisites, key: "coursePrerequisites" }),
      },
      breadcrumbList({ baseUrl: APP_URL, items: [SEO.HOME_BREADCRUMB, ...courseTrail({ catalogue, course: page.course })], locale }),
    ],
  }
}

export const lessonStructuredData = ({
  catalogue,
  course,
  lesson,
  locale,
}: {
  readonly catalogue: string
  readonly course: Pick<Course["page"]["course"], "slug" | "title">
  readonly lesson: Pick<Course["pageLesson"], "slug" | "summary" | "title">
  readonly locale: I18n["locale"]
}): Seo["structuredData"] =>
  buildWebPageStructuredData({
    breadcrumb: lesson.title,
    description: lesson.summary,
    locale,
    parents: courseTrail({ catalogue, course }),
    pathname: lessonPath({ course: course.slug, lesson: lesson.slug }),
    title: lessonPageTitle({ course: course.title, lesson: lesson.title }),
  })

export const catalogueStructuredData = ({
  breadcrumb,
  courses,
  description,
  locale,
  title,
}: {
  readonly breadcrumb: string
  readonly courses: readonly Pick<Course["catalogueCourse"], "slug">[]
  readonly description: string
  readonly locale: I18n["locale"]
  readonly title: string
}): Seo["structuredData"] => {
  const list = {
    "@id": `${localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.COURSES.INDEX })}#courses`,
    "@type": "ItemList",
    itemListElement: courses.map((entry, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: localizedUrl({ baseUrl: APP_URL, locale, pathname: coursePath(entry.slug) }),
    })),
  }

  return buildWebPageStructuredData({
    about: [list],
    breadcrumb,
    description,
    locale,
    mainEntity: { "@id": list["@id"] },
    pathname: ROUTES.COURSES.INDEX,
    title,
    type: SEO.WEB_PAGE_TYPE.COLLECTION,
  })
}
