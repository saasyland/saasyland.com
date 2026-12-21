import * as zod from "zod"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL, COURSE_STATUS, COURSE_STATUSES } from "~/src/modules/course/course.constants"
import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON_ACCESS, LESSON_STATUS, LESSON_STATUSES } from "~/src/modules/lesson/lesson.constants"

import { TEST_VIDEO } from "~/e2e/data/videos"
import { ROUTES } from "~/src/routes"

const FOUNDATIONS = {
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c0a1",
  summary: { "en-US": "The shape of the code before any feature.", "pl-PL": "Kształt kodu przed pierwszą funkcją." },
  title: { "en-US": "Foundations", "ja-JP": "コードの基礎", "pl-PL": "Podstawy" },
} as const

export const TEST_QUALITY_CHAPTER = {
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c0a2",
  summary: { "en-US": "What keeps the code shippable." },
  title: { "en-US": "Quality and shipping", "ja-JP": "品質管理とリリース", "pl-PL": "Jakość i wdrożenia" },
} as const

export const TEST_COURSE = {
  chapters: [FOUNDATIONS, TEST_QUALITY_CHAPTER],
  icon: COURSE_ICON.MAP,
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c0c0",
  kind: COURSE_KIND.COURSE,
  level: COURSE_LEVEL.INTERMEDIATE,
  outcomes: { "en-US": ["Follow one request end to end", "Add a module the way the code expects"] },
  prerequisites: { "en-US": ["The project running locally"] },
  slug: "the-walkthrough",
  summary: {
    "en-US": "How the code you receive works, subsystem by subsystem.",
    "pl-PL": "Jak działa kod, który otrzymujesz, moduł po module.",
  },
  title: { "en-US": "The walkthrough", "ja-JP": "コードのウォークスルー", "pl-PL": "Przewodnik po kodzie" },
} as const

export const testLessonPath = (slug: string): string => `${ROUTES.COURSES}/${TEST_COURSE.slug}/${slug}`

export const TEST_PREVIEW_LESSON = {
  access: LESSON_ACCESS.PREVIEW,
  chapterId: FOUNDATIONS.id,
  description: { "en-US": "Every feature starts at a module.\n\nOpen `src/modules` and follow one table." },
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c001",
  keyMoments: [{ label: { "en-US": "The modules folder" }, seconds: 1 }],
  slug: "module-boundaries",
  summary: { "en-US": "Why every feature starts at the module boundary." },
  title: {
    "en-US": "Architecture and module boundaries",
    "ja-JP": "アーキテクチャとモジュールの境界",
    "pl-PL": "Architektura i granice modułów",
  },
  videoId: TEST_VIDEO.id,
} as const

export const TEST_ACCOUNT_LESSON = {
  access: LESSON_ACCESS.ACCOUNT,
  chapterId: FOUNDATIONS.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c002",
  keyMoments: [],
  slug: "auth-and-sessions",
  summary: { "en-US": "Sessions, cookies and the edge cases." },
  title: { "en-US": "Authentication and session security", "ja-JP": "認証とセッションのセキュリティ" },
  videoId: TEST_VIDEO.id,
} as const

export const TEST_PAID_LESSON = {
  access: LESSON_ACCESS.PAID,
  chapterId: FOUNDATIONS.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c003",
  keyMoments: [],
  slug: "billing-and-webhooks",
  summary: { "en-US": "The webhook that must not charge twice." },
  title: { "en-US": "Billing, webhooks and pricing models", "ja-JP": "課金、Webhook、料金モデル" },
  videoId: TEST_VIDEO.id,
} as const

export const TEST_LESSON_WITHOUT_VIDEO = {
  access: LESSON_ACCESS.PAID,
  chapterId: TEST_QUALITY_CHAPTER.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c004",
  keyMoments: [],
  slug: "coverage-gate",
  summary: { "en-US": "Test strategy and the coverage gate." },
  title: { "en-US": "Test strategy and the coverage gate", "ja-JP": "テスト戦略とカバレッジゲート" },
} as const

const DEPLOYS_LESSON = {
  access: LESSON_ACCESS.PAID,
  chapterId: TEST_QUALITY_CHAPTER.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c005",
  keyMoments: [],
  slug: "deploys",
  summary: { "en-US": "Previews per pull request and production on merge." },
  title: { "en-US": "Deploys you never run by hand", "ja-JP": "手作業では実行しないデプロイ" },
} as const

const ROLLBACKS_LESSON = {
  access: LESSON_ACCESS.PAID,
  chapterId: TEST_QUALITY_CHAPTER.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c006",
  keyMoments: [],
  slug: "rollbacks",
  summary: { "en-US": "See what production does and roll back safely." },
  title: { "en-US": "Logs and rollbacks", "ja-JP": "ログとロールバック" },
} as const

export const TEST_LESSONS = [
  TEST_PREVIEW_LESSON,
  TEST_ACCOUNT_LESSON,
  TEST_PAID_LESSON,
  TEST_LESSON_WITHOUT_VIDEO,
  DEPLOYS_LESSON,
  ROLLBACKS_LESSON,
] as const

export const TEST_WORKBOOK = {
  file: "e2e/fixtures/attachment/workbook.pdf",
  fileName: "workbook.pdf",
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000d001",
  kind: LESSON_ATTACHMENT_KIND.FILE,
  lessonId: TEST_PREVIEW_LESSON.id,
  title: { "en-US": "Module workbook" },
} as const

export const TEST_REFERENCE = {
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000d002",
  kind: LESSON_ATTACHMENT_KIND.LINK,
  lessonId: TEST_PREVIEW_LESSON.id,
  title: { "en-US": "Modules reference" },
  url: "/docs/conventions/modules",
} as const

export const TEST_CHECKLIST = {
  file: "e2e/fixtures/attachment/workbook.pdf",
  fileName: "webhooks.pdf",
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000d003",
  kind: LESSON_ATTACHMENT_KIND.FILE,
  lessonId: TEST_PAID_LESSON.id,
  title: { "en-US": "Webhook checklist" },
} as const

export const TEST_MATERIALS = [TEST_WORKBOOK, TEST_REFERENCE, TEST_CHECKLIST] as const

export const BUILT_COURSE_PATH = {
  BUILD: "/__test/courses/build",
  REMOVE: "/__test/courses/remove",
} as const

export const BUILT_COURSE_SLUG_PREFIX = "e2e-"

const idSchema = zod.uuid().default(() => crypto.randomUUID())

export const builtLessonSchema = zod.object({
  id: idSchema,
  materials: zod.array(zod.string()).default([]),
  slug: zod.string(),
  status: zod.enum(LESSON_STATUSES).default(LESSON_STATUS.PUBLISHED),
  title: zod.string(),
})

export const builtCourseSlugSchema = zod.string().startsWith(BUILT_COURSE_SLUG_PREFIX)

const builtChapterSchema = zod.object({ id: idSchema, lessons: zod.array(builtLessonSchema), title: zod.string() })

export const builtCourseSchema = zod.object({
  chapters: zod.array(builtChapterSchema),
  id: idSchema,
  slug: builtCourseSlugSchema,
  status: zod.enum(COURSE_STATUSES).default(COURSE_STATUS.PUBLISHED),
  title: zod.string(),
})

export type BuiltCourse = zod.infer<typeof builtCourseSchema>

export type BuiltLesson = zod.infer<typeof builtLessonSchema>
