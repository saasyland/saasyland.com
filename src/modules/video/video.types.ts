import type * as zod from "zod"

import type { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import type { getVideos } from "~/src/modules/video/use-cases/get-videos"
import type { parseProbe, planRenditions, planStoryboard } from "~/src/modules/video/video.encoding"
import type { planEncoding } from "~/src/modules/video/video.pipeline"
import type { createPlayback } from "~/src/modules/video/video.playback"
import type { video } from "~/src/modules/video/video.schema"
import type { videoZodSchemas } from "~/src/modules/video/video.zod"

export interface Video {
  select: typeof video.$inferSelect
  insert: typeof video.$inferInsert
  playback: Awaited<ReturnType<typeof createPlayback>>
  libraryVideo: Awaited<ReturnType<typeof getVideos>>["rows"][number]
  source: ReturnType<typeof parseProbe>
  rendition: ReturnType<typeof planRenditions>[number]
  storyboard: ReturnType<typeof planStoryboard>
  encodingPlan: Awaited<ReturnType<typeof planEncoding>>
  byteRange: zod.output<typeof videoZodSchemas.byteRange>
  getVideos: zod.input<typeof paginationZodSchemas.pagination>
  mediaRequest: zod.output<typeof videoZodSchemas.mediaRequest>
  probe: zod.output<typeof videoZodSchemas.probe>
  registerVideo: zod.input<typeof videoZodSchemas.registerVideo>
  videoIdInput: zod.input<typeof videoZodSchemas.videoIdInput>
  videoStream: zod.output<typeof videoZodSchemas.videoStream>
}
