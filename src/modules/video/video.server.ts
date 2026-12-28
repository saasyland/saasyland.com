import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { and, eq } from "drizzle-orm"

import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { video } from "~/src/modules/video/video.schema"
import type { Video } from "~/src/modules/video/video.types"
import { videoDirectory } from "~/src/modules/video/video.utils"

export const playableVideo = and(eq(video.id, lesson.videoId), eq(lesson.format, LESSON.FORMAT.VIDEO))

const removeObjects = async (prefix: string): Promise<void> => {
  const page = await env.MEDIA.list({ prefix })
  if (page.objects.length === 0) {
    return
  }

  await env.MEDIA.delete(page.objects.map((object) => object.key))

  if (page.truncated) {
    await removeObjects(prefix)
  }
}

export const removeVideoObjects = (videoId: Video["select"]["id"]): Promise<void> => removeObjects(videoDirectory(videoId))
