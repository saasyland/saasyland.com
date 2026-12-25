import { R2_DELETE_KEYS_MAX } from "~/src/integrations/cloudflare/r2.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

const batchesOf = (keys: readonly string[]): string[][] =>
  Array.from({ length: Math.ceil(keys.length / R2_DELETE_KEYS_MAX) }, (_, index) =>
    keys.slice(index * R2_DELETE_KEYS_MAX, (index + 1) * R2_DELETE_KEYS_MAX),
  )

export const deleteObjectsOfDeletedRows = async ({
  bucket,
  keys,
}: {
  readonly bucket: R2Bucket
  readonly keys: readonly string[]
}): Promise<void> => {
  const deleted = await attemptAsync(() => Array.fromAsync(batchesOf(keys), (batch) => bucket.delete(batch)))

  if (deleted.ok) {
    return
  }

  logger.error({ details: { keys: keys.length }, error: deleted.error, event: LOG_EVENT.R2.DELETE })
}
