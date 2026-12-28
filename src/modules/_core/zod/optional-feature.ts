import * as zod from "zod"

const manifest = zod.record(zod.string(), zod.unknown())

const scripts = zod.record(zod.string(), zod.string()).default({})

export const optionalFeatureZodSchemas = {
  manifest,
  scripts,
}
