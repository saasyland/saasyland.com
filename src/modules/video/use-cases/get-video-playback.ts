import { env } from "cloudflare:workers"

import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { VIDEO } from "~/src/modules/video/video.constants"
import { createPlayback } from "~/src/modules/video/video.playback"
import { video } from "~/src/modules/video/video.schema"
import type { Video } from "~/src/modules/video/video.types"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

export const getVideoPlayback = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ video: ["read"] })])
  .validator((input: Video["videoIdInput"]) => videoZodSchemas.videoIdInput.parse(input))
  .handler(async ({ data: { videoId } }) => {
    const row = foundRow(
      await db.select({ captionLocales: video.captionLocales, id: video.id }).from(video).where(eq(video.id, videoId)).limit(1),
    )

    return createPlayback({ now: Date.now(), secret: env.AUTH_SECRET, video: row })
  })

export const videoPlaybackQuery = ({ videoId }: Video["videoIdInput"]) =>
  queryOptions({
    queryFn: () => getVideoPlayback({ data: { videoId } }),
    queryKey: [...VIDEO.QUERY_KEYS.PLAYBACK, videoId],
  })
