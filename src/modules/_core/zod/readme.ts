import * as zod from "zod"

const demoSeed = zod.object({ seeded: zod.array(zod.string()) })

const repository = zod.object({ stargazers_count: zod.int().nonnegative() })

export const readmeZodSchemas = {
  demoSeed,
  repository,
}
