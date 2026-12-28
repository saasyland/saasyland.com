import type * as zod from "zod"

import type { GITHUB } from "~/src/integrations/github/github.constants"
import type { githubZodSchemas } from "~/src/integrations/github/github.zod"

export interface Github {
  appCredentials: zod.output<typeof githubZodSchemas.credentials>
  checkRun: zod.output<typeof githubZodSchemas.checkRun>
  postPublishStep: (typeof GITHUB.POST_PUBLISH_STEP)[keyof typeof GITHUB.POST_PUBLISH_STEP]
  pullRequest: zod.output<typeof githubZodSchemas.pullRequest>
}
