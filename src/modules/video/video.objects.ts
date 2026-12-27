import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { videoDirectory } from "~/src/modules/video/video.files"
import type { Video } from "~/src/modules/video/video.types"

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
