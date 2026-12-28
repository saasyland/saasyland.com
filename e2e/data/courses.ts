import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { TEST_VIDEO } from "~/e2e/data/videos"
import { ROUTES } from "~/src/routes"

export const BUILT_COURSE_SLUG_PREFIX = "e2e-"

const FOUNDATIONS = {
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c0a1",
  summary: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "The shape of the code before any feature.",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Kształt kodu przed pierwszą funkcją.",
  },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Foundations",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "コードの基礎",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Podstawy",
  },
} as const

export const TEST_QUALITY_CHAPTER = {
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c0a2",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "What keeps the code shippable." },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Quality and shipping",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "品質管理とリリース",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Jakość i wdrożenia",
  },
} as const

export const TEST_COURSE = {
  chapters: [FOUNDATIONS, TEST_QUALITY_CHAPTER],
  icon: COURSE.ICON.MAP,
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c0c0",
  kind: COURSE.KIND.COURSE,
  level: COURSE.LEVEL.INTERMEDIATE,
  outcomes: { [I18N.SUPPORTED_LOCALE.EN_US]: ["Follow one request end to end", "Add a module the way the code expects"] },
  prerequisites: { [I18N.SUPPORTED_LOCALE.EN_US]: ["The project running locally"] },
  slug: "the-walkthrough",
  summary: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "How the code you receive works, subsystem by subsystem.",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Jak działa kod, który otrzymujesz, moduł po module.",
  },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "The walkthrough",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "コードのウォークスルー",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Przewodnik po kodzie",
  },
} as const

export const testLessonPath = (slug: string): string => `${ROUTES.COURSES.INDEX}/${TEST_COURSE.slug}/${slug}`

export const TEST_PREVIEW_LESSON = {
  access: LESSON.ACCESS.PREVIEW,
  chapterId: FOUNDATIONS.id,
  description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Every feature starts at a module.\n\nOpen `src/modules` and follow one table." },
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c001",
  keyMoments: [{ label: { [I18N.SUPPORTED_LOCALE.EN_US]: "The modules folder" }, seconds: 1 }],
  slug: "module-boundaries",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Why every feature starts at the module boundary." },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Architecture and module boundaries",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "アーキテクチャとモジュールの境界",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Architektura i granice modułów",
  },
  videoId: TEST_VIDEO.id,
} as const

export const TEST_ACCOUNT_LESSON = {
  access: LESSON.ACCESS.ACCOUNT,
  chapterId: FOUNDATIONS.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c002",
  keyMoments: [],
  slug: "auth-and-sessions",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Sessions, cookies and the edge cases." },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Authentication and session security",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "認証とセッションのセキュリティ",
  },
  videoId: TEST_VIDEO.id,
} as const

export const TEST_PAID_LESSON = {
  access: LESSON.ACCESS.PAID,
  chapterId: FOUNDATIONS.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c003",
  keyMoments: [],
  slug: "billing-and-webhooks",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "The webhook that must not charge twice." },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Billing, webhooks and pricing models",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "課金、Webhook、料金モデル",
  },
  videoId: TEST_VIDEO.id,
} as const

export const TEST_LESSON_WITHOUT_VIDEO = {
  access: LESSON.ACCESS.PAID,
  chapterId: TEST_QUALITY_CHAPTER.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c004",
  keyMoments: [],
  slug: "coverage-gate",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Test strategy and the coverage gate." },
  title: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Test strategy and the coverage gate",
    [I18N.SUPPORTED_LOCALE.JA_JP]: "テスト戦略とカバレッジゲート",
  },
} as const

const DEPLOYS_LESSON = {
  access: LESSON.ACCESS.PAID,
  chapterId: TEST_QUALITY_CHAPTER.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c005",
  keyMoments: [],
  slug: "deploys",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Previews per pull request and production on merge." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deploys you never run by hand", [I18N.SUPPORTED_LOCALE.JA_JP]: "手作業では実行しないデプロイ" },
} as const

const ROLLBACKS_LESSON = {
  access: LESSON.ACCESS.PAID,
  chapterId: TEST_QUALITY_CHAPTER.id,
  description: {},
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000c006",
  keyMoments: [],
  slug: "rollbacks",
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "See what production does and roll back safely." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Logs and rollbacks", [I18N.SUPPORTED_LOCALE.JA_JP]: "ログとロールバック" },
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
  kind: LESSON_ATTACHMENT.KIND.FILE,
  lessonId: TEST_PREVIEW_LESSON.id,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Module workbook" },
} as const

export const TEST_REFERENCE = {
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000d002",
  kind: LESSON_ATTACHMENT.KIND.LINK,
  lessonId: TEST_PREVIEW_LESSON.id,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Modules reference" },
  url: "/docs/conventions/modules",
} as const

export const TEST_CHECKLIST = {
  file: "e2e/fixtures/attachment/workbook.pdf",
  fileName: "webhooks.pdf",
  id: "0195a2b4-6c8d-7e9f-8a0b-00000000d003",
  kind: LESSON_ATTACHMENT.KIND.FILE,
  lessonId: TEST_PAID_LESSON.id,
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Webhook checklist" },
} as const

export const TEST_MATERIALS = [TEST_WORKBOOK, TEST_REFERENCE, TEST_CHECKLIST] as const

export const BUILT_COURSE_PATH = {
  BUILD: "/__test/courses/build",
  REMOVE: "/__test/courses/remove",
} as const
