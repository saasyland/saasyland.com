import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { VIDEO } from "~/src/modules/video/video.constants"
import { video } from "~/src/modules/video/video.schema"
import { removeVideoObjects } from "~/src/modules/video/video.server"
import type { Video } from "~/src/modules/video/video.types"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

export const deleteVideo = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ video: ["delete"] })])
  .validator((input: Video["videoIdInput"]) => videoZodSchemas.videoIdInput.parse(input))
  .handler(async ({ data }) => {
    const row = foundRow(await db.delete(video).where(eq(video.id, data.videoId)).returning({ id: video.id }))

    await removeVideoObjects(row.id)

    return row
  })

export const deleteVideoMutation = mutationOptions({
  mutationFn: (data: Video["videoIdInput"]) => deleteVideo({ data }),
  mutationKey: VIDEO.MUTATION_KEYS.DELETE,
})
