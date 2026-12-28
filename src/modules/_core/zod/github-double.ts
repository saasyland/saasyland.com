import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

const DEFAULT_STAR_COUNT = 42

const appSecrets = zod.object({
  GITHUB_APP_ID: zod.string(),
  GITHUB_APP_INSTALLATION_ID: zod.string(),
  GITHUB_APP_PRIVATE_KEY: zod.string(),
})

const commit = zod.strictObject({ message: zod.string().min(1), parents: zod.array(zod.string()).length(1), tree: zod.string() })

const createReference = zod.strictObject({ ref: zod.string().startsWith("refs/heads/"), sha: zod.string() })

const jwt = zod.object({ exp: zod.number(), iat: zod.number(), iss: zod.string() })

const moveReference = zod.strictObject({ force: zod.literal(false), sha: zod.string() })

const pullRequest = zod.strictObject({
  base: zod.literal(GITHUB.MAIN_BRANCH),
  body: zod.string().min(1),
  head: zod.string().min(1),
  title: zod.string().min(1),
})

const tokenRequest = zod.strictObject({ repositories: zod.tuple([zod.literal(GITHUB.REPOSITORY.NAME)]) })

const starCount = zod.string().regex(/^\d+$/u).transform(Number).default(DEFAULT_STAR_COUNT)

const treeEntry = zod.strictObject({
  content: zod.string(),
  mode: zod.literal(GITHUB.FILE_MODE),
  path: zod.string().min(1),
  type: zod.literal("blob"),
})

const tree = zod.strictObject({ base_tree: zod.string(), tree: zod.array(treeEntry).min(1) })

export const githubDoubleZodSchemas = {
  appSecrets,
  commit,
  createReference,
  jwt,
  moveReference,
  pullRequest,
  starCount,
  tokenRequest,
  tree,
}
