import { eq, isNotNull } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"
import { LESSON_IDS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { courseQuery } from "~/src/modules/course/use-cases/get-course"
import { courseShowcaseQuery } from "~/src/modules/course/use-cases/get-course-showcase"
import { saveLessonProgressMutation } from "~/src/modules/lesson-progress/use-cases/save-lesson-progress"
import { lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { user } from "~/src/modules/user/user.schema"

import { attemptAsync } from "~/src/lib/errors/result"
import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const COURSE_SLUG = "the-walkthrough"

const LESSON_SLUG = { ACCOUNT: "sessions", PAID: "billing", PAID_WITHOUT_VIDEO: "coverage", PREVIEW: "boundaries" } as const

const holderOf = ({ status, tier }: { readonly status: License["select"]["status"]; readonly tier: License["select"]["tier"] }): string =>
  `learner-${tier}-${status}`

const LICENCES = LICENSE.TIERS.flatMap((tier) =>
  Object.values(LICENSE.STATUS).map((status) => ({ status, tier, userId: holderOf({ status, tier }) })),
)

const GUEST = { role: AUTH.ROLE.CUSTOMER, userId: undefined }
const ACCOUNT = { role: AUTH.ROLE.CUSTOMER, userId: "learner-account" }
const STAFF = { role: AUTH.ROLE.ADMIN, userId: "learner-staff" }
const LICENCE_HOLDERS = LICENCES.map(({ userId }) => ({ role: AUTH.ROLE.CUSTOMER, userId }))
const COURSE_HOLDERS: ReadonlySet<string> = new Set([
  holderOf({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.AGENCY }),
  holderOf({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.COMPLETE }),
])

const VIEWERS = [GUEST, ACCOUNT, ...LICENCE_HOLDERS, STAFF]

type Viewer = (typeof VIEWERS)[number]

const FIRST_OPENED_AT = new Date("2026-11-20T10:00:00.000Z")
const LATER = new Date("2026-11-21T10:00:00.000Z")

const WORKS = { ok: true }

const refused = (code: ErrorCodes["code"]) => ({ error: { code }, ok: false })

const LESSONS_OF_A_GUEST = [
  { locked: false, playback: WORKS, progress: refused(ERROR_CODES.UNAUTHORIZED.code), slug: LESSON_SLUG.PREVIEW },
  {
    locked: true,
    playback: refused(ERROR_CODES.UNAUTHORIZED.code),
    progress: refused(ERROR_CODES.UNAUTHORIZED.code),
    slug: LESSON_SLUG.ACCOUNT,
  },
  {
    locked: true,
    playback: refused(ERROR_CODES.UNAUTHORIZED.code),
    progress: refused(ERROR_CODES.UNAUTHORIZED.code),
    slug: LESSON_SLUG.PAID,
  },
  {
    locked: true,
    playback: refused(ERROR_CODES.NOT_FOUND.code),
    progress: refused(ERROR_CODES.UNAUTHORIZED.code),
    slug: LESSON_SLUG.PAID_WITHOUT_VIDEO,
  },
]

const LESSONS_OF_AN_ACCOUNT = [
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.PREVIEW },
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.ACCOUNT },
  { locked: true, playback: refused(ERROR_CODES.FORBIDDEN.code), progress: refused(ERROR_CODES.FORBIDDEN.code), slug: LESSON_SLUG.PAID },
  {
    locked: true,
    playback: refused(ERROR_CODES.NOT_FOUND.code),
    progress: refused(ERROR_CODES.FORBIDDEN.code),
    slug: LESSON_SLUG.PAID_WITHOUT_VIDEO,
  },
]

const LESSONS_OF_A_COURSE_HOLDER = [
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.PREVIEW },
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.ACCOUNT },
  { locked: false, playback: WORKS, progress: WORKS, slug: LESSON_SLUG.PAID },
  { locked: false, playback: refused(ERROR_CODES.NOT_FOUND.code), progress: WORKS, slug: LESSON_SLUG.PAID_WITHOUT_VIDEO },
]

const viewAs = ({ role, userId }: Viewer): void => {
  if (userId) {
    signInAs({ id: userId, role })
  } else {
    signOut()
  }
}

const lessonsOf = async (viewer: Viewer) => {
  viewAs(viewer)
  const { chapters } = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: COURSE_SLUG }))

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
  await Array.fromAsync(slugs, (lessonSlug) =>
    Promise.allSettled([
      executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale: I18N.SUPPORTED_LOCALE.EN_US })),
      executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug })),
    ]),
  )
}

const firstLessons = async () => {
  const rows = await db
    .select({ at: license.lessonOpenedAt, lessonId: license.openedLessonId, userId: user.id })
    .from(license)
    .innerJoin(user, eq(user.id, license.userId))
    .where(isNotNull(license.lessonOpenedAt))

  return rows.toSorted((left, right) => left.userId.localeCompare(right.userId))
}

const seedLicences = async (): Promise<void> => {
  await seedCatalogue()
  await db.delete(license)
  await db
    .insert(user)
    .values(VIEWERS.flatMap(({ userId }) => (userId ? [{ email: `${userId}@example.test`, id: userId, name: "Learner" }] : [])))
  await db
    .insert(license)
    .values(LICENCES.map(({ status, tier, userId }) => ({ id: `licence-${userId}`, polarCustomerId: "customer", status, tier, userId })))
}

describe("course access through a licence", () => {
  beforeEach(seedLicences)

  it("records the first paid lesson an active Complete or Agency licence opens as the first use of the purchase, and only that one", async () => {
    vi.setSystemTime(FIRST_OPENED_AT)
    await Array.fromAsync(VIEWERS, (viewer) => openEveryLesson({ slugs: [LESSON_SLUG.PREVIEW, LESSON_SLUG.ACCOUNT], viewer }))

    await expect(firstLessons()).resolves.toStrictEqual([])

    await Array.fromAsync(VIEWERS, (viewer) => openEveryLesson({ slugs: [LESSON_SLUG.PAID], viewer }))

    vi.setSystemTime(LATER)
    await Array.fromAsync(VIEWERS, (viewer) => openEveryLesson({ slugs: [LESSON_SLUG.PAID_WITHOUT_VIDEO, LESSON_SLUG.PAID], viewer }))

    await expect(firstLessons()).resolves.toStrictEqual(
      [LICENSE.TIER.AGENCY, LICENSE.TIER.COMPLETE].map((tier) => ({
        at: FIRST_OPENED_AT,
        lessonId: LESSON_IDS.PAID,
        userId: holderOf({ status: LICENSE.STATUS.ACTIVE, tier }),
      })),
    )
  })

  it("records nothing for a Complete holder who must still confirm their email", async () => {
    signInAs({ emailVerified: false, id: holderOf({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.COMPLETE }) })

    await executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUG.PAID, locale: I18N.SUPPORTED_LOCALE.EN_US }))

    await expect(firstLessons()).resolves.toStrictEqual([])
  })

  it("keeps paid lessons locked for a Complete holder until they confirm their email, on the course page, the catalogue and the landing page", async () => {
    signInAs({ emailVerified: false, id: holderOf({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.COMPLETE }) })

    const page = await executeQuery(courseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, slug: COURSE_SLUG }))

    expect(page.viewer).toStrictEqual({ mustConfirmEmail: true, signedIn: true })
    expect(page.chapters.flatMap(({ lessons }) => lessons).find(({ slug }) => slug === LESSON_SLUG.PAID)?.locked).toBe(true)
    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUG.PAID }))).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )

    const catalogue = await executeQuery(catalogueQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

    expect(catalogue.viewer).toStrictEqual({ mustConfirmEmail: true, signedIn: true, unlocked: false })

    const showcase = await executeQuery(courseShowcaseQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US }))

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
