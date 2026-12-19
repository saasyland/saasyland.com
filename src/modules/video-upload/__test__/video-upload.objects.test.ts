import { env } from "cloudflare:workers"

import { afterEach, expect, it, vi } from "vite-plus/test"

import { R2_DELETE_KEYS_MAX } from "~/src/integrations/cloudflare/r2.constants"

import { VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"
import { removeUploadObjects } from "~/src/modules/video-upload/video-upload.objects"

afterEach(() => {
  vi.restoreAllMocks()
})

it("removes the files of more uploads than one R2 call takes, in two calls", async () => {
  const uploads = Array.from({ length: R2_DELETE_KEYS_MAX + 1 }, (_, index) => ({
    multipartId: `multipart-${String(index)}`,
    objectKey: `uploads/${String(index)}.mp4`,
    status: VIDEO_UPLOAD_STATUS.QUEUED,
  }))
  const deletes = vi.spyOn(env.MEDIA, "delete")

  await removeUploadObjects(uploads)

  expect(deletes).toHaveBeenCalledTimes(2)
})
