import { R2_DELETE_KEYS_MAX } from "~/src/integrations/cloudflare/r2.constants"

import { mapInSequence } from "~/src/lib/sequence"

const DELETE_FAILED_EVENT = "r2.delete.failed"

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
  await mapInSequence({ items: batchesOf(keys), run: (batch) => bucket.delete(batch) }).catch((error: unknown) => {
    console.error({ event: DELETE_FAILED_EVENT, keys: keys.length }, error)
  })
}
