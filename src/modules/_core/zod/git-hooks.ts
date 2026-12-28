import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { isCommitType } from "~/src/lib/git-hooks/commit-rules"

const issue = zod.coerce.number().int().positive()

const branch = zod.object({ issue, type: zod.string().refine((type) => isCommitType(type)) })

const reference = zod.object({ issue, repository: zod.string().default(GITHUB.REPOSITORY.NAME) })

export const gitHooksZodSchemas = {
  branch,
  reference,
}
