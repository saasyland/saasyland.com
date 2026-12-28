import * as zod from "zod"

const listedObjects = zod.array(zod.object({ etag: zod.string(), key: zod.string(), size: zod.number() }))

export const r2ZodSchemas = {
  listedObjects,
}
