import { env } from "cloudflare:workers"

import { isNotFound } from "@tanstack/react-router"
import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import {
  IDS,
  LESSON_IDS,
  USERS,
  makeTextLesson,
  playLessonOn,
  seedCatalogue,
  takeVideoOff,
} from "~/src/modules/course/__test__/fixtures/catalogue"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { serveAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.delivery"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { getLesson, lessonQuery } from "~/src/modules/lesson/use-cases/get-lesson"
import { lessonPlaybackQuery } from "~/src/modules/lesson/use-cases/get-lesson-playback"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { present } from "~/src/lib/testing/lib/present"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut, visitAs } from "~/src/lib/testing/lib/session"

vi.mock(import("~/src/modules/lesson/lesson.server"), async (importOriginal) => {
  const { withTestCourseAccess } = await import("~/src/modules/course/__test__/fixtures/course-access")

  return withTestCourseAccess(importOriginal)
})

const COURSE_SLUG = "the-walkthrough"
const FILE_CONTENT = "%PDF-1.7"
const LESSON_TEXT = "The whole lesson, written out."
const LESSON_SLUGS = { ACCOUNT: "sessions", PAID: "billing", PREVIEW: "boundaries" } as const
const SIGNED_PLAYLIST = new RegExp(`^/media/[\\da-z]+\\.[\\da-f]{64}/${IDS.VIDEO}/master\\.m3u8$`, "u")

const page = ({
  lessonSlug,
  locale = I18N.SUPPORTED_LOCALE.EN_US,
}: {
  readonly lessonSlug: string
  readonly locale?: typeof I18N.SUPPORTED_LOCALE.EN_US | typeof I18N.SUPPORTED_LOCALE.PL_PL
}) => executeQuery(lessonQuery({ courseSlug: COURSE_SLUG, lessonSlug, locale }))

const writeTextLesson = async (id: string): Promise<void> => {
  await makeTextLesson(id)
  await db
    .update(lesson)
    .set({ description: { [I18N.SUPPORTED_LOCALE.EN_US]: LESSON_TEXT } })
    .where(eq(lesson.id, id))
}

const MATERIALS = [
  { file: "01960000-0000-7000-8000-00000000d001", lessonId: LESSON_IDS.PREVIEW, link: "01960000-0000-7000-8000-00000000d101" },
  { file: "01960000-0000-7000-8000-00000000d002", lessonId: LESSON_IDS.ACCOUNT, link: "01960000-0000-7000-8000-00000000d102" },
  { file: "01960000-0000-7000-8000-00000000d003", lessonId: LESSON_IDS.PAID, link: "01960000-0000-7000-8000-00000000d103" },
] as const

const [PREVIEW_MATERIALS] = MATERIALS

const seedMaterials = async (): Promise<void> => {
  await db.insert(lessonAttachment).values(
    MATERIALS.flatMap(({ file, lessonId, link }) => [
      {
        contentType: LESSON_ATTACHMENT.FILE_TYPES.pdf,
        id: file,
        kind: LESSON_ATTACHMENT.KIND.FILE,
        lessonId,
        objectKey: attachmentObjectKey({ attachmentId: file, fileName: "slides.pdf" }),
        position: 1,
        sizeBytes: FILE_CONTENT.length,
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides", [I18N.SUPPORTED_LOCALE.PL_PL]: "Slajdy" },
      },
      {
        id: link,
        kind: LESSON_ATTACHMENT.KIND.LINK,
        lessonId,
        position: 2,
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" },
        url: "/docs/features/courses",
      },
    ]),
  )
  await Promise.all(
    MATERIALS.map(({ file }) => env.MEDIA.put(attachmentObjectKey({ attachmentId: file, fileName: "slides.pdf" }), FILE_CONTENT)),
  )
}

const hrefsOf = async (lessonSlug: string) => {
  const { lesson: detail } = await page({ lessonSlug })

  return detail.attachments.map(({ href }) => href)
}

beforeEach(async () => {
  await seedCatalogue()
  await seedMaterials()
})

describe("the lesson a visitor opens", () => {
  it("returns the course outline, the lesson with its text and its neighbours", async () => {
    signOut()
    await db
      .update(lesson)
      .set({
        description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start with `README.md`.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Zacznij od `README.md`." },
        keyMoments: [
          { label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Install" }, seconds: 5 },
          { label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Run", [I18N.SUPPORTED_LOCALE.PL_PL]: "Uruchom" }, seconds: 42 },
        ],
      })
      .where(eq(lesson.id, LESSON_IDS.ACCOUNT))

    const data = await page({ lessonSlug: LESSON_SLUGS.ACCOUNT, locale: I18N.SUPPORTED_LOCALE.PL_PL })

    expect(data.course).toMatchObject({ slug: COURSE_SLUG, title: "Przewodnik" })
    expect(data.chapters.map(({ lessons }) => lessons.map(({ slug }) => slug))).toStrictEqual([
      ["boundaries", "sessions"],
      ["billing", "coverage"],
    ])
    expect(data.lesson).toMatchObject({
      captionLocales: [I18N.SUPPORTED_LOCALE.EN_US],
      description: "Zacznij od `README.md`.",
      id: LESSON_IDS.ACCOUNT,
      keyMoments: [
        { label: "Install", seconds: 5 },
        { label: "Uruchom", seconds: 42 },
      ],
      locked: true,
      recording: false,
      slug: LESSON_SLUGS.ACCOUNT,
    })
    expect(data.previous?.slug).toBe("boundaries")
    expect(data.next?.slug).toBe("billing")
    expect(data.viewer).toStrictEqual({ mustConfirmEmail: false, signedIn: false })
  })

  it("lists the materials in order with their titles, kinds and sizes", async () => {
    signOut()

    const data = await page({ lessonSlug: LESSON_SLUGS.PREVIEW, locale: I18N.SUPPORTED_LOCALE.PL_PL })
    const { attachments } = data.lesson
    const [file] = attachments

    expect(file?.href).toMatch(
      new RegExp(`^${STATIC_FILES.PATH_PREFIX.LESSON_ATTACHMENT}/[\\da-z]+\\.[\\da-f]{64}/${PREVIEW_MATERIALS.file}/slides\\.pdf$`, "u"),
    )
    expect(attachments).toStrictEqual([
      {
        contentType: LESSON_ATTACHMENT.FILE_TYPES.pdf,
        fileName: "slides.pdf",
        href: file?.href,
        id: PREVIEW_MATERIALS.file,
        kind: LESSON_ATTACHMENT.KIND.FILE,
        sizeBytes: FILE_CONTENT.length,
        title: "Slajdy",
      },
      { href: "/docs/features/courses", id: PREVIEW_MATERIALS.link, kind: LESSON_ATTACHMENT.KIND.LINK, title: "Docs" },
    ])
  })

  it.each([
    { name: "a guest", opens: [LESSON_SLUGS.PREVIEW], visit: signOut },
    {
      name: "an account without course access",
      opens: [LESSON_SLUGS.PREVIEW, LESSON_SLUGS.ACCOUNT],
      visit: visitAs({ id: USERS.VISITOR }),
    },
    { name: "a licence holder", opens: Object.values(LESSON_SLUGS), visit: visitAs({ id: USERS.ENTITLED }) },
  ])("gives $name the materials of exactly the lessons they may open", async ({ opens, visit }) => {
    visit()

    await Array.fromAsync(Object.values(LESSON_SLUGS), async (slug) => {
      const allowed = opens.includes(slug)
      const hrefs = await hrefsOf(slug)

      expect(hrefs.map(Boolean)).toStrictEqual([allowed, allowed])
    })
  })

  it("gives staff the materials of every lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(hrefsOf(LESSON_SLUGS.PAID)).resolves.not.toContain(undefined)
  })

  it("signs a download that the Worker serves", async () => {
    signInAs({ id: USERS.ENTITLED })
    const { lesson: detail } = await page({ lessonSlug: LESSON_SLUGS.PAID })
    const [file] = detail.attachments

    const response = await serveAttachment({ request: new Request(`https://saasyland.test${present(file?.href)}`) })

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(response.text()).resolves.toBe(FILE_CONTENT)
  })

  it("shows a text lesson as ready, with no length and no stream", async () => {
    signOut()
    await makeTextLesson(LESSON_IDS.PREVIEW)

    const text = await page({ lessonSlug: LESSON_SLUGS.PREVIEW })

    expect(text.lesson).toMatchObject({ captionLocales: [], durationMs: null, format: LESSON.FORMAT.TEXT, locked: false, recording: false })
    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUGS.PREVIEW }))).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })

  it("shows a lesson without a video as being recorded until a video is attached", async () => {
    signOut()
    await takeVideoOff(LESSON_IDS.PREVIEW)

    const recording = await page({ lessonSlug: LESSON_SLUGS.PREVIEW })

    expect(recording.lesson).toMatchObject({ captionLocales: [], durationMs: null, recording: true })
    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUGS.PREVIEW }))).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )

    await playLessonOn({ lessonId: LESSON_IDS.PREVIEW, videoId: IDS.VIDEO })

    const replaced = await page({ lessonSlug: LESSON_SLUGS.PREVIEW })

    expect(replaced.lesson).toMatchObject({ captionLocales: [I18N.SUPPORTED_LOCALE.EN_US], durationMs: 125_000, recording: false })
    await expect(executeQuery(lessonPlaybackQuery({ courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUGS.PREVIEW }))).resolves.toHaveProperty(
      "src",
    )
  })

  it("shows a lesson without a video as being recorded", async () => {
    signInAs({ id: USERS.ENTITLED })

    const coverage = await page({ lessonSlug: "coverage" })

    expect(coverage.lesson).toMatchObject({ durationMs: null, recording: true })
  })

  it.each([
    { courseSlug: COURSE_SLUG, lessonSlug: "unfinished", name: "an unpublished lesson" },
    { courseSlug: COURSE_SLUG, lessonSlug: "missing", name: "a missing lesson" },
    { courseSlug: "unreleased", lessonSlug: "boundaries", name: "a lesson of an unpublished course" },
    { courseSlug: "missing", lessonSlug: "boundaries", name: "a missing course" },
  ])("reports $name as not found", async ({ courseSlug, lessonSlug }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(lessonQuery({ courseSlug, lessonSlug, locale: I18N.SUPPORTED_LOCALE.EN_US }))).rejects.toSatisfy(isNotFound)
  })
})

describe("getLesson's text of a lesson without a video", () => {
  it.each([
    { lessonId: LESSON_IDS.ACCOUNT, lessonKind: "an account lesson", slug: LESSON_SLUGS.ACCOUNT, visit: signOut, visitor: "a guest" },
    {
      lessonId: LESSON_IDS.PAID,
      lessonKind: "a paid lesson",
      slug: LESSON_SLUGS.PAID,
      visit: visitAs({ id: USERS.VISITOR }),
      visitor: "a free account",
    },
  ])("keeps the text of $lessonKind without a video from $visitor", async ({ lessonId, slug, visit }) => {
    await writeTextLesson(lessonId)
    visit()

    const data = await page({ lessonSlug: slug })

    expect(data.lesson).toMatchObject({ description: "", locked: true })
    expect(JSON.stringify(data)).not.toContain(LESSON_TEXT)
  })

  it("gives the text of a paid lesson without a video to a licence holder, but not to a preload that would open it unrecorded", async () => {
    await writeTextLesson(LESSON_IDS.PAID)
    signInAs({ id: USERS.ENTITLED })

    const preloaded = await getLesson({
      data: { courseSlug: COURSE_SLUG, lessonSlug: LESSON_SLUGS.PAID, locale: I18N.SUPPORTED_LOCALE.EN_US, preload: true },
    })

    expect(preloaded).toMatchObject({ lesson: { description: "" }, withheld: true })
    await expect(page({ lessonSlug: LESSON_SLUGS.PAID })).resolves.toMatchObject({ lesson: { description: LESSON_TEXT, locked: false } })
  })
})

describe("getLesson's stream", () => {
  it.each([
    { name: "a guest", plays: [LESSON_SLUGS.PREVIEW], visit: signOut },
    {
      name: "an account without course access",
      plays: [LESSON_SLUGS.PREVIEW, LESSON_SLUGS.ACCOUNT],
      visit: visitAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER }),
    },
    { name: "a licence holder", plays: Object.values(LESSON_SLUGS), visit: visitAs({ id: USERS.ENTITLED, role: AUTH.ROLE.CUSTOMER }) },
    { name: "staff", plays: Object.values(LESSON_SLUGS), visit: visitAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN }) },
  ])("signs the stream of exactly the lessons $name may play", async ({ plays, visit }) => {
    visit()

    const pages = await Promise.all(
      Object.values(LESSON_SLUGS).map(async (slug) => {
        const { playback } = await page({ lessonSlug: slug })

        return { playback, slug }
      }),
    )
    const signed = pages.filter(({ playback }) => playback)

    expect(signed.map(({ slug }) => slug).toSorted(codeUnitOrder)).toStrictEqual([...plays].toSorted(codeUnitOrder))

    for (const { playback } of signed) {
      expect(playback?.src).toMatch(SIGNED_PLAYLIST)
      expect(playback?.captions.map(({ locale }) => locale)).toStrictEqual([I18N.SUPPORTED_LOCALE.EN_US])
    }
  })

  it("signs no stream for a lesson being recorded or a text lesson", async () => {
    signInAs({ id: USERS.ENTITLED })
    await makeTextLesson(LESSON_IDS.PREVIEW)

    const [coverage, text] = await Promise.all([page({ lessonSlug: "coverage" }), page({ lessonSlug: LESSON_SLUGS.PREVIEW })])

    expect(coverage).not.toHaveProperty("playback")
    expect(text).not.toHaveProperty("playback")
  })
})
