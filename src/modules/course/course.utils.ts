import { type QueryClient, type UseMutationOptions, mutationOptions } from "@tanstack/react-query"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"
import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import {
  type BreadcrumbItem,
  HOME_BREADCRUMB,
  ORGANIZATION,
  SCHEMA_CONTEXT,
  type StructuredDataNode,
  WEB_PAGE_TYPE,
} from "~/src/modules/_core/constants/seo"
import { MILLISECONDS_PER_MINUTE, MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { editableList } from "~/src/modules/_core/utils/localized-text"
import { COURSE_EDITOR_SCOPE_ID, COURSE_MODE, COURSE_OFFER_CATEGORY, COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { COURSE_COVER_FORMATS, COURSE_COVER_SIZE, courseCoverImage } from "~/src/modules/course/course.cover"
import type { Course } from "~/src/modules/course/course.types"
import { COURSE_ACCESS_GRANTS, GUEST, hasLessonAccess } from "~/src/modules/lesson/lesson.access"
import { LESSON_ACCESS, LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"
import type { Lesson as LessonModule } from "~/src/modules/lesson/lesson.types"

import { formatClock } from "~/src/lib/duration"
import { formatOfFile } from "~/src/lib/file-format"
import { type ShareImage, absoluteUrl, breadcrumbList, buildWebPageStructuredData, fittingTitle, localizedUrl } from "~/src/lib/seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

type Lesson = Course["pageLesson"]

const refreshAfterLastChange = async (client: QueryClient): Promise<void> => {
  if (client.isMutating({ predicate: ({ options }) => options.scope?.id === COURSE_EDITOR_SCOPE_ID }) === 1) {
    await client.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
  }
}

export const courseEditorMutation = <TData, TVariables, TOnMutateResult = unknown>({
  onError,
  onSuccess,
  queryClient,
  ...options
}: Omit<UseMutationOptions<TData, Error, TVariables, TOnMutateResult>, "onSettled" | "scope"> & {
  readonly queryClient: QueryClient
}) =>
  mutationOptions({
    ...options,

    onError: async (...settled) => {
      await refreshAfterLastChange(queryClient)
      await onError?.(...settled)
    },

    onSuccess: async (...settled) => {
      await refreshAfterLastChange(queryClient)
      await onSuccess?.(...settled)
    },

    scope: { id: COURSE_EDITOR_SCOPE_ID },
  })

export const courseLessons = (page: Course["page"]): Lesson[] => page.chapters.flatMap(({ lessons }) => lessons)

export const lessonNumber = ({ lessons, slug }: { readonly lessons: readonly Pick<Lesson, "slug">[]; readonly slug: string }): number =>
  lessons.findIndex((lesson) => lesson.slug === slug) + FIRST_POSITION

export const isAvailable = (lesson: Pick<Lesson, "locked" | "recording">): boolean => !lesson.locked && !lesson.recording

export const isPlayable = (lesson: Pick<Lesson, "format" | "locked" | "recording">): boolean =>
  lesson.format === LESSON_FORMAT.VIDEO && isAvailable(lesson)

export const isFreePreview = (lesson: Pick<Lesson, "access" | "recording">): boolean =>
  lesson.access === LESSON_ACCESS.PREVIEW && !lesson.recording

export const isOpenToVisitors = (lesson: Pick<Lesson, "access" | "recording">): boolean =>
  hasLessonAccess({ access: lesson.access, viewer: GUEST }) && !lesson.recording

export const lessonTotals = (lessons: readonly Pick<Lesson, "access" | "durationMs" | "recording">[]) => ({
  durationMs: lessons.reduce((total, { durationMs }) => total + (durationMs ?? 0), 0),
  lessons: lessons.length,
  previews: lessons.filter((lesson) => isFreePreview(lesson)).length,
  recorded: lessons.filter(({ recording }) => !recording).length,
})

export const nextLessonToWatch = (lessons: readonly Lesson[]): Lesson | undefined => {
  const available = lessons.filter((lesson) => isAvailable(lesson))
  const [firstAvailable] = available

  return available.find((lesson) => !lesson.completed) ?? firstAvailable
}

export const locateLesson = ({ lessons, slug }: { readonly lessons: readonly Lesson[]; readonly slug: string }) => {
  const index = lessons.findIndex((lesson) => lesson.slug === slug)

  return { lesson: lessons[index], next: lessons[index + 1], previous: lessons[index - 1] }
}

export const findEditorLesson = ({
  editor,
  lessonId,
}: {
  readonly editor: Course["editor"]
  readonly lessonId: string
}): Course["editorLesson"] | undefined => editor.chapters.flatMap(({ lessons }) => lessons).find((lesson) => lesson.id === lessonId)

export const courseFormValues = (course: Course["select"]): Course["courseForm"] => ({
  icon: course.icon,
  kind: course.kind,
  level: course.level,
  outcomes: editableList(course.outcomes),
  prerequisites: editableList(course.prerequisites),
  slug: course.slug,
  status: course.status,
  summary: course.summary,
  title: course.title,
})

export const lessonFormValues = (lesson: Course["editorLesson"]): LessonModule["lessonForm"] => ({
  access: lesson.access,
  description: lesson.description,
  keyMoments: lesson.keyMoments.map(({ label, seconds }, index) => ({
    at: formatClock(seconds * MILLISECONDS_PER_SECOND),
    id: String(index),
    label,
  })),
  slug: lesson.slug,
  status: lesson.status,
  summary: lesson.summary,
  title: lesson.title,
})

const shareImageSchema = zod.object({ cover: zod.string(), title: zod.string() }).transform(({ cover, title }, context): ShareImage => {
  const format = formatOfFile({ formats: COURSE_COVER_FORMATS, name: cover })
  if (!format) {
    context.addIssue({ code: "custom", input: cover, message: "coverTypeUnknown" })

    return zod.NEVER
  }

  return { ...COURSE_COVER_SIZE, alt: title, path: courseCoverImage(cover).src, type: format.contentType }
})

export const courseShareImage = (course: { readonly cover: string | null; readonly title: string }): ShareImage | undefined =>
  shareImageSchema.safeParse(course).data

export const coursePath = (slug: string): string => `${ROUTES.COURSES}/${slug}`

export const lessonPath = ({ course, lesson }: { readonly course: string; readonly lesson: string }): string =>
  `${coursePath(course)}/${lesson}`

export const lessonPageTitle = ({ course, lesson }: { readonly course: string; readonly lesson: string }): string =>
  fittingTitle({ full: `${lesson} · ${course}`, short: lesson })

const offerCategory = (lessons: readonly Lesson[]): string => {
  if (lessons.every((lesson) => lesson.access !== LESSON_ACCESS.PAID)) {
    return COURSE_OFFER_CATEGORY.FREE
  }

  const isPartlyOpen = lessons.some((lesson) => lesson.access !== LESSON_ACCESS.PAID && !lesson.recording)

  return isPartlyOpen ? COURSE_OFFER_CATEGORY.PARTIALLY_FREE : COURSE_OFFER_CATEGORY.PAID
}

const courseOffers = ({ category, url }: { readonly category: string; readonly url: string }): StructuredDataNode[] => {
  const prices = category === COURSE_OFFER_CATEGORY.FREE ? [0] : COURSE_ACCESS_GRANTS.map((grant) => grant.price)

  return prices.map((price) => ({ "@type": "Offer", category, price, priceCurrency: CURRENCY_FORMAT.currency, url }))
}

const courseInstance = (lessons: readonly Lesson[]): StructuredDataNode => {
  const minutes = Math.ceil(lessonTotals(lessons).durationMs / MILLISECONDS_PER_MINUTE)
  const instance = { "@type": "CourseInstance", courseMode: COURSE_MODE.ONLINE }

  return minutes > 0 ? { ...instance, courseWorkload: `PT${String(minutes)}M` } : instance
}

const optionalList = ({ items, key }: { readonly items: readonly string[]; readonly key: string }): StructuredDataNode =>
  items.length > 0 ? { [key]: items } : {}

const courseTrail = ({
  catalogue,
  course,
}: {
  readonly catalogue: string
  readonly course: Pick<Course["page"]["course"], "slug" | "title">
}): BreadcrumbItem[] => [
  { name: catalogue, pathname: ROUTES.COURSES },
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
  readonly locale: SupportedLocale
  readonly page: Course["page"]
}): StructuredDataNode => {
  const lessons = courseLessons(page)
  const pathname = coursePath(page.course.slug)
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })
  const category = offerCategory(lessons)
  const image = courseShareImage(page.course)

  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      {
        "@id": `${url}#course`,
        "@type": "Course",
        description: page.course.summary,
        educationalLevel: level,
        hasCourseInstance: [courseInstance(lessons)],
        inLanguage: locale,
        isAccessibleForFree: category === COURSE_OFFER_CATEGORY.FREE,
        name: page.course.title,
        offers: courseOffers({ category, url }),
        provider: ORGANIZATION,
        url,
        ...(image && { image: absoluteUrl({ baseUrl: APP_URL, path: image.path }) }),
        ...optionalList({ items: page.course.outcomes, key: "teaches" }),
        ...optionalList({ items: page.course.prerequisites, key: "coursePrerequisites" }),
      },
      breadcrumbList({ baseUrl: APP_URL, items: [HOME_BREADCRUMB, ...courseTrail({ catalogue, course: page.course })], locale }),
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
  readonly lesson: { readonly slug: string; readonly summary: string; readonly title: string }
  readonly locale: SupportedLocale
}): StructuredDataNode =>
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
  readonly locale: SupportedLocale
  readonly title: string
}): StructuredDataNode => {
  const list = {
    "@id": `${localizedUrl({ baseUrl: APP_URL, locale, pathname: ROUTES.COURSES })}#courses`,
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
    pathname: ROUTES.COURSES,
    title,
    type: WEB_PAGE_TYPE.COLLECTION,
  })
}
