import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import { R2 } from "~/src/integrations/cloudflare-r2/r2.constants"

import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { removeUploadObjects } from "~/src/modules/video-upload/video-upload.server"

describe(removeUploadObjects, () => {
  it("removes the files of more uploads than one R2 call takes, in two calls", async () => {
    const uploads = Array.from({ length: R2.DELETE_KEYS_MAX + 1 }, (_, index) => ({
      multipartId: `multipart-${index}`,
      objectKey: `uploads/${index}.mp4`,
      status: VIDEO_UPLOAD.STATUS.QUEUED,
    }))
    const deletes = vi.spyOn(env.MEDIA, "delete")

    await removeUploadObjects(uploads)

    expect(deletes).toHaveBeenCalledTimes(2)
  })
})
