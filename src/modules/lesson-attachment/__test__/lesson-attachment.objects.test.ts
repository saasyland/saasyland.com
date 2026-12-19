import { env } from "cloudflare:workers"

import { afterEach, expect, it, vi } from "vite-plus/test"

import { R2_DELETE_KEYS_MAX } from "~/src/integrations/cloudflare/r2.constants"

import { removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.objects"

afterEach(() => {
  vi.restoreAllMocks()
})

it("removes the files of more attachments than one R2 call takes, in two calls", async () => {
  const keys = Array.from({ length: R2_DELETE_KEYS_MAX + 1 }, (_, index) => `attachments/${String(index)}.pdf`)
  const deletes = vi.spyOn(env.MEDIA, "delete")

  await removeAttachmentObjects(keys)

  expect(deletes).toHaveBeenCalledTimes(2)
})
