import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES, type ErrorCode } from "~/src/modules/_core/constants/errors"
import { LESSON_IDS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"
import { courseShowcaseQuery } from "~/src/modules/course/use-cases/get-course-showcase"
import { saveLessonProgressMutation } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { COURSE_ACCESS_GRANTS } from "~/src/modules/lesson/lesson.access"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"
import { LICENSE_STATUS, LICENSE_TIER, LICENSE_TIERS, type LicenseStatus, type LicenseTier } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { user } from "~/src/modules/user/user.schema"

import { TIER_PRICES } from "~/src/data/license"

import { attemptAsync } from "~/src/lib/result"

import { ROUTES } from "~/src/routes"

const COURSE_SLUG = "the-walkthrough"

const LESSON_SLUG = { ACCOUNT: "sessions", PAID: "billing", PAID_WITHOUT_VIDEO: "coverage", PREVIEW: "boundaries" } as const

const holderOf = ({ status, tier }: { readonly status: LicenseStatus; readonly tier: LicenseTier }): string => `learner-${tier}-${status}`

const LICENCES = LICENSE_TIERS.flatMap((tier) =>
  Object.values(LICENSE_STATUS).map((status) => ({ status, tier, userId: holderOf({ status, tier }) })),
)

const GUEST = { role: ROLE_CODES.CUSTOMER, userId: undefined }
const ACCOUNT = { role: ROLE_CODES.CUSTOMER, userId: "learner-account" }
const STAFF = { role: ROLE_CODES.ADMIN, userId: "learner-staff" }
const LICENCE_HOLDERS = LICENCES.map(({ userId }) => ({ role: ROLE_CODES.CUSTOMER, userId }))
const COURSE_HOLDERS: ReadonlySet<string> = new Set([
  holderOf({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.AGENCY }),
  holderOf({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE }),
])

const VIEWERS = [GUEST, ACCOUNT, ...LICENCE_HOLDERS, STAFF]

type Viewer = (typeof VIEWERS)[number]

const FIRST_OPENED_AT = new Date("2026-11-20T10:00:00.000Z")
const LATER = new Date("2026-11-21T10:00:00.000Z")

const WORKS = { ok: true }

const refused = (code: ErrorCode) => ({ error: { code }, ok: false })

const LESSONS_OF_A_GUEST = [
  { locked: false, playback: WORKS, progress: refused(ERROR_CODES.UNAUTHORIZED), slug: LESSON_SLUG.PREVIEW },
  { locked: true, playback: refused(ERROR_CODES.UNAUTHORIZED), progress: refused(ERROR_CODES.UNAUTHORIZED), slug: LESSON_SLUG.ACCOUNT },
  { locked: true, playback: refused(ERROR_CODES.UNAUTHORIZED), progress: refused(ERROR_CODES.UNAUTHORIZED), slug: LESSON_SLUG.PAID },
  {
    locked: true,
    playback: refused(ERROR_CODES.NOT_FOUND),
    progress: refused(ERROR_CODES.UNAUTHORIZED),
    slug: LESSON_SLUG.PAID_WITHOUT_VIDEO,
  },
]

const LESSONS_OF_AN_ACCOUNT = [
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.PREVIEW },
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.ACCOUNT },
  { locked: true, playback: refused(ERROR_CODES.FORBIDDEN), progress: refused(ERROR_CODES.FORBIDDEN), slug: LESSON_SLUG.PAID },
  {
    locked: true,
    playback: refused(ERROR_CODES.NOT_FOUND),
    progress: refused(ERROR_CODES.FORBIDDEN),
    slug: LESSON_SLUG.PAID_WITHOUT_VIDEO,
  },
]

const LESSONS_OF_A_COURSE_HOLDER = [
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.PREVIEW },
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.ACCOUNT },
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.PAID },
  { locked: false, playback: refused(ERROR_CODES.NOT_FOUND), progress: WORKS, slug: LESSON_SLUG.PAID_WITHOUT_VIDEO },
]

const viewAs = ({ role, userId }: Viewer): void => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/"))
  vi.spyOn(auth.api, "getSession").mockResolvedValue(
    userId === undefined ? createMissingAuthSessionResult() : createAuthSessionFixture({ role, userId }),
  )
}

const lessonsOf = async (viewer: Viewer) => {
  viewAs(viewer)
  const { chapters } = await executeQuery(courseQuery({ locale: "en-US", slug: COURSE_SLUG }))

  return Array.fromAsync(
    chapters.flatMap(({ lessons }) => lessons),
    async ({ id, locked, slug }) => ({
      locked,
      playback: await attemptAsync(() => executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: slug }))),

      progress: await attemptAsync(() =>
        executeMutation({ options: saveLessonProgressMutation, variables: { completed: false, lessonId: id, positionMs: 0 } }),
      ),

      slug,
    }),
  )
}

const openEveryLesson = async ({ slugs, viewer }: { readonly slugs: readonly string[]; readonly viewer: Viewer }): Promise<void> => {
  viewAs(viewer)
  for (const lessonSlug of slugs) {
    await Promise.allSettled([
      executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale: "en-US" })),
      executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug })),
    ])
  }
}

const firstLessons = async () => {
  const rows = await db
    .select({ at: license.lessonOpenedAt, lessonId: license.openedLessonId, userId: user.id })
    .from(license)
    .innerJoin(user, eq(user.id, license.userId))

  return rows.filter(({ at }) => at !== null).toSorted((left, right) => left.userId.localeCompare(right.userId))
}

const seedLicences = async (): Promise<void> => {
  await seedCatalogue()
  await db.delete(license)
  await db
    .insert(user)
    .values(
      VIEWERS.flatMap(({ userId }) => (userId === undefined ? [] : [{ email: `${userId}@example.test`, id: userId, name: "Learner" }])),
    )
  await db
    .insert(license)
    .values(LICENCES.map(({ status, tier, userId }) => ({ id: `licence-${userId}`, polarCustomerId: "customer", status, tier, userId })))
}

const restoreClock = (): void => {
  vi.restoreAllMocks()
  vi.useRealTimers()
}

describe("course access through a licence", () => {
  beforeEach(seedLicences)

  afterEach(restoreClock)

  it("is the one way of unlocking paid lessons", () => {
    expect(COURSE_ACCESS_GRANTS.map(({ holders, includedWith, key, offer }) => ({ holders, includedWith, key, offer }))).toStrictEqual([
      {
        holders: "components.custom.pricing.courseAccess.holders",
        includedWith: [
          `components.custom.pricing.tiers.${LICENSE_TIER.COMPLETE}.name`,
          `components.custom.pricing.tiers.${LICENSE_TIER.AGENCY}.name`,
        ],
        key: "license",
        offer: `components.custom.pricing.tiers.${LICENSE_TIER.COMPLETE}.name`,
      },
    ])
  })

  it("offers Complete at its price on the licence page, coming back to the lesson afterwards", () => {
    const lesson = `/courses/${COURSE_SLUG}/${LESSON_SLUG.PAID}`

    expect(COURSE_ACCESS_GRANTS.map(({ price, unlock }) => ({ price, unlock: unlock(lesson) }))).toStrictEqual([
      {
        price: TIER_PRICES[LICENSE_TIER.COMPLETE],
        unlock: { search: { redirect: lesson, tier: LICENSE_TIER.COMPLETE }, to: ROUTES.APP.LICENSE },
      },
    ])
  })

  it("records the first paid lesson an active Complete or Agency licence opens as the first use of the purchase, and only that one", async () => {
    vi.useFakeTimers({ now: FIRST_OPENED_AT, toFake: ["Date"] })
    for (const viewer of VIEWERS) {
      await openEveryLesson({ slugs: [LESSON_SLUG.PREVIEW, LESSON_SLUG.ACCOUNT], viewer })
    }

    await expect(firstLessons()).resolves.toStrictEqual([])

    for (const viewer of VIEWERS) {
      await openEveryLesson({ slugs: [LESSON_SLUG.PAID], viewer })
    }

    vi.setSystemTime(LATER)
    for (const viewer of VIEWERS) {
      await openEveryLesson({ slugs: [LESSON_SLUG.PAID_WITHOUT_VIDEO, LESSON_SLUG.PAID], viewer })
    }

    await expect(firstLessons()).resolves.toStrictEqual(
      [LICENSE_TIER.AGENCY, LICENSE_TIER.COMPLETE].map((tier) => ({
        at: FIRST_OPENED_AT,
        lessonId: LESSON_IDS.PAID,
        userId: holderOf({ status: LICENSE_STATUS.ACTIVE, tier }),
      })),
    )
  })

  it("records nothing for a Complete holder who must still confirm their email", async () => {
    const holder = createAuthSessionFixture({ userId: holderOf({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE }) })
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/"))
    vi.spyOn(auth.api, "getSession").mockResolvedValue({ ...holder, user: { ...holder.user, emailVerified: false } })

    await executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUG.PAID, locale: "en-US" }))

    await expect(firstLessons()).resolves.toStrictEqual([])
  })

  it("keeps paid lessons locked for a Complete holder until they confirm their email, on the course page, the catalogue and the landing page", async () => {
    const holder = createAuthSessionFixture({ userId: holderOf({ status: LICENSE_STATUS.ACTIVE, tier: LICENSE_TIER.COMPLETE }) })
    vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/"))
    vi.spyOn(auth.api, "getSession").mockResolvedValue({ ...holder, user: { ...holder.user, emailVerified: false } })

    const page = await executeQuery(courseQuery({ locale: "en-US", slug: COURSE_SLUG }))

    expect(page.viewer).toStrictEqual({ mustConfirmEmail: true, signedIn: true })
    expect(page.chapters.flatMap(({ lessons }) => lessons).find(({ slug }) => slug === LESSON_SLUG.PAID)?.locked).toBe(true)
    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUG.PAID }))).rejects.toThrow(
      ERROR_CODES.FORBIDDEN,
    )

    const catalogue = await executeQuery(catalogueQuery({ locale: "en-US" }))

    expect(catalogue.viewer).toStrictEqual({ mustConfirmEmail: true, signedIn: true, unlocked: false })

    const showcase = await executeQuery(courseShowcaseQuery({ locale: "en-US" }))

    expect(showcase.flatMap(({ lessons }) => lessons).map(({ locked, slug }) => [slug, locked])).toStrictEqual([
      [LESSON_SLUG.PREVIEW, false],
      [LESSON_SLUG.ACCOUNT, false],
      [LESSON_SLUG.PAID, true],
      [LESSON_SLUG.PAID_WITHOUT_VIDEO, true],
    ])
  })
})

describe("who watches which lesson", () => {
  beforeEach(seedLicences)

  afterEach(restoreClock)

  it("lets a guest watch the preview lesson alone and save no progress", async () => {
    await expect(lessonsOf(GUEST)).resolves.toMatchObject(LESSONS_OF_A_GUEST)
  })

  it.each([ACCOUNT, ...LICENCE_HOLDERS.filter(({ userId }) => !COURSE_HOLDERS.has(userId))])(
    "keeps the paid lessons from $userId",
    async (viewer) => {
      await expect(lessonsOf(viewer)).resolves.toMatchObject(LESSONS_OF_AN_ACCOUNT)
    },
  )

  it.each([STAFF, ...LICENCE_HOLDERS.filter(({ userId }) => COURSE_HOLDERS.has(userId))])(
    "opens every lesson to $userId",
    async (viewer) => {
      await expect(lessonsOf(viewer)).resolves.toMatchObject(LESSONS_OF_A_COURSE_HOLDER)
    },
  )
})
