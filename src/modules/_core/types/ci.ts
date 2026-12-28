import type * as zod from "zod"

import type { CI } from "~/src/modules/_core/constants/ci"
import type { ciZodSchemas } from "~/src/modules/_core/zod/ci"
import type { gitHooksZodSchemas } from "~/src/modules/_core/zod/git-hooks"

export interface Ci {
  describedPullRequest: {
    readonly body: string
    readonly isFork: boolean
    readonly issues: readonly Ci["templateIssue"][]
    readonly types: readonly string[]
  }
  gh: (args: readonly string[]) => {
    readonly status: number
    readonly stdout: string
  }
  issueReference: zod.infer<typeof gitHooksZodSchemas.reference>
  linkedCommit: {
    readonly footers: readonly Ci["resolvedReference"][]
    readonly oid: string
    readonly title: string
  }
  linkedPullRequest: {
    readonly branch: string
    readonly closingIssues: readonly Ci["issueReference"][]
    readonly commits: readonly Ci["linkedCommit"][]
    readonly title: string
    readonly totalCommits: number
  }
  referenceKind: (typeof CI.REFERENCE_KIND)[keyof typeof CI.REFERENCE_KIND]
  reportedIssue: zod.infer<typeof ciZodSchemas.issue>
  resolvedReference: {
    readonly kind: Ci["referenceKind"]
    readonly reference: Ci["issueReference"]
  }
  templateIssue: zod.infer<typeof ciZodSchemas.templateIssue>
  updates: zod.infer<typeof ciZodSchemas.updates>
}
