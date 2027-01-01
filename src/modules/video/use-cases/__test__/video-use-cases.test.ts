import { env } from "cloudflare:workers"

import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { deleteVideoMutation } from "~/src/modules/video/use-cases/delete-video"
import { videoPlaybackQuery } from "~/src/modules/video/use-cases/get-video-playback"
import { getVideosPageQuery, getVideosQuery } from "~/src/modules/video/use-cases/get-videos"
import { VIDEO } from "~/src/modules/video/video.constants"
import { video } from "~/src/modules/video/video.schema"
import type { Video } from "~/src/modules/video/video.types"
import { videoObjectKey } from "~/src/modules/video/video.utils"

import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const FIRST_ID = "0195a2b4-6c8d-7e9f-8a0b-000000000001"
const SECOND_ID = "0195a2b4-6c8d-7e9f-8a0b-000000000002"
const MISSING_ID = "0195a2b4-6c8d-7e9f-8a0b-000000000009"

const row = ({
  createdAt,
  id,
  overrides = {},
}: {
  readonly createdAt: string
  readonly id: string
  readonly overrides?: Partial<Video["insert"]>
}): Video["insert"] => ({
  captionLocales: [],
  createdAt: new Date(createdAt),
  durationMs: 754_000,
  height: 1080,
  id,
  sizeBytes: 120_000_000,
  title: `Lesson ${id.slice(-1)}`,
  width: 1920,
  ...overrides,
})

beforeEach(async () => {
  await db.delete(video)
  await db
    .insert(video)
    .values([
      row({ createdAt: "2026-11-01T00:00:00Z", id: FIRST_ID }),
      row({ createdAt: "2026-11-02T00:00:00Z", id: SECOND_ID, overrides: { captionLocales: [I18N.SUPPORTED_LOCALE.EN_US] } }),
    ])
})

describe("getVideos", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = getVideosPageQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()

    expect(queryKey.slice(0, VIDEO.QUERY_KEYS.LIST.length)).toStrictEqual(VIDEO.QUERY_KEYS.LIST)
  })

  it("lists the newest videos first with the total", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    const page = await executeQuery(getVideosQuery)

    expect(page.total).toBe(2)
    expect(page.rows.map(({ id }) => id)).toStrictEqual([SECOND_ID, FIRST_ID])
    expect(page.rows[0]?.captionLocales).toStrictEqual([I18N.SUPPORTED_LOCALE.EN_US])
  })

  it("pages through the library", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    const page = await executeQuery(getVideosPageQuery({ pageIndex: 1, pageSize: 1 }))

    expect(page).toMatchObject({ rows: [{ id: FIRST_ID }], total: 2 })
  })

  it("is closed to customers", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(getVideosQuery)).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("getVideoPlayback", () => {
  it("signs the stream, poster, storyboard and captions of a video", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    const playback = await executeQuery(videoPlaybackQuery({ videoId: SECOND_ID }))

    expect(playback.src).toMatch(new RegExp(`^/media/[\\da-z]+\\.[\\da-f]{64}/${SECOND_ID}/master\\.m3u8$`, "u"))
    expect(playback.captions.map(({ locale }) => locale)).toStrictEqual([I18N.SUPPORTED_LOCALE.EN_US])
  })

  it("reports a video that does not exist", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(videoPlaybackQuery({ videoId: MISSING_ID }))).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("is closed to customers", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(videoPlaybackQuery({ videoId: FIRST_ID }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("deleteVideo", () => {
  const FILES = ["master.m3u8", "720p/index.m3u8", "720p/seg-00000.m4s", "poster.webp"]

  beforeEach(async () => {
    await Array.fromAsync(FILES, async (file) => {
      await env.MEDIA.put(videoObjectKey({ file, videoId: FIRST_ID }), file)
      await env.MEDIA.put(videoObjectKey({ file, videoId: SECOND_ID }), file)
    })
  })

  it("removes the row and every file of that video only", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: deleteVideoMutation, variables: { videoId: FIRST_ID } })).resolves.toStrictEqual({
      id: FIRST_ID,
    })

    const remaining = await db.select({ id: video.id }).from(video)
    const deleted = await env.MEDIA.list({ prefix: `videos/${FIRST_ID}/` })
    const kept = await env.MEDIA.list({ prefix: `videos/${SECOND_ID}/` })

    expect(remaining).toStrictEqual([{ id: SECOND_ID }])
    expect(deleted.objects).toStrictEqual([])
    expect(kept.objects).toHaveLength(FILES.length)
  })

  it("follows the listing cursor until every page is deleted", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const list = env.MEDIA.list.bind(env.MEDIA)
    const pages = vi.spyOn(env.MEDIA, "list").mockImplementation((options) => list({ ...options, limit: 1 }))

    await executeMutation({ options: deleteVideoMutation, variables: { videoId: FIRST_ID } })
    const left = await list({ prefix: `videos/${FIRST_ID}/` })

    expect(left.objects).toStrictEqual([])
    expect(pages).toHaveBeenCalledTimes(FILES.length)
  })

  it("removes a row whose files are already gone", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    await db.insert(video).values(row({ createdAt: "2026-11-03T00:00:00Z", id: MISSING_ID }))
    const remove = vi.spyOn(env.MEDIA, "delete")

    await expect(executeMutation({ options: deleteVideoMutation, variables: { videoId: MISSING_ID } })).resolves.toStrictEqual({
      id: MISSING_ID,
    })
    expect(remove).not.toHaveBeenCalled()
  })

  it("reports a video that does not exist without touching storage", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const remove = vi.spyOn(env.MEDIA, "delete")

    await expect(executeMutation({ options: deleteVideoMutation, variables: { videoId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
    expect(remove).not.toHaveBeenCalled()
  })

  it("is closed to customers", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: deleteVideoMutation, variables: { videoId: FIRST_ID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
    await expect(db.select({ id: video.id }).from(video)).resolves.toHaveLength(2)
  })
})
