import * as zod from "zod"

const manifest = zod.record(zod.string(), zod.json())

const scripts = zod.record(zod.string(), zod.string()).default({})

export const optionalFeatureZodSchemas = {
  manifest,
  scripts,
}
