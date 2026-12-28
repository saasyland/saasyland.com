import * as zod from "zod"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { VIDEO } from "~/src/modules/video/video.constants"
import type { video } from "~/src/modules/video/video.schema"

const videoIdInput = zod.object({
  videoId: fieldsZodSchemas.id,
})

const dimensionField = zod.int().positive()

const videoStream = zod.object({ height: dimensionField, width: dimensionField } satisfies ColumnFields<typeof video>)

const registerVideo = videoStream.extend({
  captionLocales: zod.array(fieldsZodSchemas.locale),
  durationMs: zod.int().positive(),
  id: zod.uuid(),
  sizeBytes: zod.int().positive(),
  title: zod.string().trim().min(ZOD_FIELDS.MIN_LENGTH).max(VIDEO.TITLE_MAX_LENGTH),
} satisfies ColumnFields<typeof video>)

const byteRange = zod.object({ end: zod.string(), start: zod.string() }).refine(({ end, start }) => Boolean(start) || Boolean(end))

const mediaRequest = zod.object({
  contentType: zod.string(),
  expires: zod.string(),
  file: zod.string(),
  signature: zod.string(),
  videoId: zod.string(),
})

const probedStream = videoStream.partial().extend({ codec_type: zod.string() })

const probe = zod.object({
  format: zod.object({ duration: zod.coerce.number().positive() }),
  streams: zod.array(probedStream),
})

export const videoZodSchemas = {
  byteRange,
  mediaRequest,
  probe,
  registerVideo,
  videoIdInput,
  videoStream,
}
