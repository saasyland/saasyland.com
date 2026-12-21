import * as zod from "zod"

import {
  SONARQUBE_API_URL,
  SONARQUBE_FAILED_GATE,
  SONARQUBE_OPEN_HOTSPOTS,
  SONARQUBE_OPEN_ISSUES,
  SONARQUBE_PAGE_SIZE,
  SONARQUBE_PROJECT_KEY,
  SONARQUBE_WAIT,
} from "~/src/integrations/sonarqube/sonarqube.constants"

import { wait } from "~/src/lib/duration"

type SonarQubeParameters = Readonly<Record<string, string>>

interface SonarQubeFinding {
  readonly file: string
  readonly line: number
  readonly message: string
  readonly rule: string
}

export interface SonarQubeTarget {
  readonly commit: string
  readonly name: string
  readonly ref: string
  readonly scope: SonarQubeParameters
}

export interface SonarQubeReport {
  readonly passed: boolean
  readonly text: string
}

const commitSchema = zod.object({ sha: zod.string() }).default({ sha: "" })

const statusSchema = zod.object({ qualityGateStatus: zod.string().default("NONE") }).default({ qualityGateStatus: "NONE" })

const analysisSchema = zod.object({ commit: commitSchema, status: statusSchema })

const branchSchema = analysisSchema.extend({ name: zod.string() })

const branchesSchema = zod.object({ branches: zod.array(branchSchema) })

const pullRequestSchema = analysisSchema.extend({ key: zod.string() })

const pullRequestsSchema = zod.object({ pullRequests: zod.array(pullRequestSchema) })

const pagingSchema = zod.object({ total: zod.int().nonnegative() })

const placeSchema = zod.object({
  component: zod.string().transform((component) => component.slice(`${SONARQUBE_PROJECT_KEY}:`.length)),
  line: zod.int().positive().default(1),
  message: zod.string(),
})

const issueSchema = placeSchema.extend({ rule: zod.string() })

const issuesSchema = zod.object({ issues: zod.array(issueSchema), paging: pagingSchema }).transform(({ issues, paging }) => ({
  findings: issues.map(({ component, line, message, rule }) => ({ file: component, line, message, rule })),
  total: paging.total,
}))

const hotspotSchema = placeSchema.extend({ ruleKey: zod.string() })

const hotspotsSchema = zod.object({ hotspots: zod.array(hotspotSchema), paging: pagingSchema }).transform(({ hotspots, paging }) => ({
  findings: hotspots.map(({ component, line, message, ruleKey }) => ({ file: component, line, message, rule: ruleKey })),
  total: paging.total,
}))

const requestSonarQube = async ({
  parameters,
  path,
}: {
  readonly parameters: SonarQubeParameters
  readonly path: string
}): Promise<unknown> => {
  const response = await fetch(`${SONARQUBE_API_URL}/${path}?${new URLSearchParams(parameters).toString()}`)

  if (!response.ok) {
    throw new Error(`SonarQube Cloud answered ${String(response.status)} to ${path}`)
  }

  return response.json()
}

const readPages = async ({
  page = 1,
  parameters,
  path,
  schema,
}: {
  readonly page?: number
  readonly parameters: SonarQubeParameters
  readonly path: string
  readonly schema: typeof hotspotsSchema | typeof issuesSchema
}): Promise<readonly SonarQubeFinding[]> => {
  const answer = await requestSonarQube({
    parameters: { ...parameters, p: String(page), ps: String(SONARQUBE_PAGE_SIZE) },
    path,
  })
  const { findings, total } = schema.parse(answer)

  if (page * SONARQUBE_PAGE_SIZE >= total) {
    return findings
  }

  return [...findings, ...(await readPages({ page: page + 1, parameters, path, schema }))]
}

const readSonarQubeFindings = async (scope: SonarQubeParameters): Promise<readonly SonarQubeFinding[]> => {
  const [issues, hotspots] = await Promise.all([
    readPages({
      parameters: { ...scope, componentKeys: SONARQUBE_PROJECT_KEY, issueStatuses: SONARQUBE_OPEN_ISSUES },
      path: "issues/search",
      schema: issuesSchema,
    }),
    readPages({
      parameters: { ...scope, projectKey: SONARQUBE_PROJECT_KEY, status: SONARQUBE_OPEN_HOTSPOTS },
      path: "hotspots/search",
      schema: hotspotsSchema,
    }),
  ])

  return [...issues, ...hotspots]
}

const readQualityGates = async ({ commit, ref }: Pick<SonarQubeTarget, "commit" | "ref">): Promise<readonly string[]> => {
  const parameters = { project: SONARQUBE_PROJECT_KEY }
  const [branches, pullRequests] = await Promise.all([
    requestSonarQube({ parameters, path: "project_branches/list" }),
    requestSonarQube({ parameters, path: "project_pull_requests/list" }),
  ])
  const analyses = [
    ...branchesSchema.parse(branches).branches.map((branch) => ({
      commit: branch.commit.sha,
      gate: branch.status.qualityGateStatus,
      ref: `refs/heads/${branch.name}`,
    })),
    ...pullRequestsSchema.parse(pullRequests).pullRequests.map((pullRequest) => ({
      commit: pullRequest.commit.sha,
      gate: pullRequest.status.qualityGateStatus,
      ref: `refs/pull/${pullRequest.key}/head`,
    })),
  ]

  return analyses.filter((analysis) => analysis.commit === commit && analysis.ref === ref).map(({ gate }) => gate)
}

const awaitQualityGates = async ({
  attempts,
  commit,
  ref,
}: Pick<SonarQubeTarget, "commit" | "ref"> & { readonly attempts: number }): Promise<readonly string[]> => {
  const gates = await readQualityGates({ commit, ref })

  if (gates.length > 0 || attempts === 1) {
    return gates
  }

  await wait(SONARQUBE_WAIT.INTERVAL_MS)

  return awaitQualityGates({ attempts: attempts - 1, commit, ref })
}

export const sonarQubeReport = async ({ commit, name, ref, scope }: SonarQubeTarget): Promise<SonarQubeReport> => {
  const gates = await awaitQualityGates({ attempts: SONARQUBE_WAIT.ATTEMPTS, commit, ref })

  if (gates.length === 0) {
    return { passed: false, text: `SonarQube Cloud has not read ${commit}, the last pushed commit of ${name}. Run this again later.` }
  }

  const findings = await readSonarQubeFindings(scope)
  const lines = findings.map(({ file, line, message, rule }) => `${file}:${String(line)} ${rule} ${message}`)

  return {
    passed: findings.length === 0 && !gates.includes(SONARQUBE_FAILED_GATE),
    text: [...lines, `SonarQube Cloud read ${name}. Findings: ${String(findings.length)}. Quality gate: ${gates.join(", ")}.`].join("\n"),
  }
}
