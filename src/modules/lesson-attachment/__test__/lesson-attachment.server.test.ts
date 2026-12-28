import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import { R2 } from "~/src/integrations/cloudflare-r2/r2.constants"

import { removeAttachmentObjects } from "~/src/modules/lesson-attachment/lesson-attachment.server"

describe(removeAttachmentObjects, () => {
  it("removes the files of more attachments than one R2 call takes, in two calls", async () => {
    const keys = Array.from({ length: R2.DELETE_KEYS_MAX + 1 }, (_, index) => `attachments/${index}.pdf`)
    const deletes = vi.spyOn(env.MEDIA, "delete")

    await removeAttachmentObjects(keys)

    expect(deletes).toHaveBeenCalledTimes(2)
  })
})
