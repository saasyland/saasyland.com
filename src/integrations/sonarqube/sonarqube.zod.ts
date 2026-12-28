import * as zod from "zod"

import { SONARQUBE } from "~/src/integrations/sonarqube/sonarqube.constants"

const commit = zod.object({ sha: zod.string() }).default({ sha: "" })

const status = zod.object({ qualityGateStatus: zod.string().default("NONE") }).default({ qualityGateStatus: "NONE" })

const analysis = zod.object({ commit, status })

const branch = analysis.extend({ name: zod.string() })

const branches = zod.object({ branches: zod.array(branch) })

const place = zod.object({
  component: zod.string().transform((component) => component.slice(`${SONARQUBE.PROJECT_KEY}:`.length)),
  line: zod.int().positive().default(1),
  message: zod.string(),
})

const hotspot = place.extend({ ruleKey: zod.string() })

const paging = zod.object({ total: zod.int().nonnegative() })

const hotspots = zod.object({ hotspots: zod.array(hotspot), paging }).transform((page) => ({
  findings: page.hotspots.map(({ component, line, message, ruleKey }) => ({ file: component, line, message, rule: ruleKey })),
  total: page.paging.total,
}))

const issue = place.extend({ rule: zod.string() })

const issues = zod.object({ issues: zod.array(issue), paging }).transform((page) => ({
  findings: page.issues.map(({ component, line, message, rule }) => ({ file: component, line, message, rule })),
  total: page.paging.total,
}))

const pullRequest = analysis.extend({ key: zod.string() })

const pullRequests = zod.object({ pullRequests: zod.array(pullRequest) })

export const sonarqubeZodSchemas = {
  branches,
  hotspots,
  issues,
  pullRequests,
}
