import { R2_DELETE_KEYS_MAX } from "~/src/integrations/cloudflare-r2/r2.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const deleteObjectsOfDeletedRows = async ({
  bucket,
  keys,
}: {
  readonly bucket: R2Bucket
  readonly keys: readonly string[]
}): Promise<void> => {
  const batches = Map.groupBy(keys, (_, index) => Math.floor(index / R2_DELETE_KEYS_MAX))
  const deleted = await attemptAsync(() => Array.fromAsync(batches.values(), (batch) => bucket.delete(batch)))

  if (deleted.ok) {
    return
  }

  logger.error({ details: { keys: keys.length }, error: deleted.error, event: LOG_EVENT.R2.DELETE })
}
