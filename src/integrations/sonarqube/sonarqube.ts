import type * as zod from "zod"

import { SONARQUBE } from "~/src/integrations/sonarqube/sonarqube.constants"
import type { Sonarqube } from "~/src/integrations/sonarqube/sonarqube.types"
import { sonarqubeZodSchemas } from "~/src/integrations/sonarqube/sonarqube.zod"

import { wait } from "~/src/lib/time/duration"

interface SonarQubeFinding {
  readonly file: string
  readonly line: number
  readonly message: string
  readonly rule: string
}

const requestSonarQube = async <TAnswer>({
  parameters,
  path,
  schema,
}: {
  readonly parameters: Sonarqube["parameters"]
  readonly path: string
  readonly schema: zod.ZodType<TAnswer>
}): Promise<TAnswer> => {
  const response = await fetch(`${SONARQUBE.API_URL}/${path}?${new URLSearchParams(parameters).toString()}`)

  if (response.ok) {
    return schema.parse(await response.json())
  }

  throw new Error(`SonarQube Cloud answered ${response.status} to ${path}`)
}

const readPages = async ({
  page = 1,
  parameters,
  path,
  schema,
}: {
  readonly page?: number
  readonly parameters: Sonarqube["parameters"]
  readonly path: string
  readonly schema: zod.ZodType<{ readonly findings: readonly SonarQubeFinding[]; readonly total: number }>
}): Promise<readonly SonarQubeFinding[]> => {
  const { findings, total } = await requestSonarQube({
    parameters: { ...parameters, p: String(page), ps: String(SONARQUBE.PAGE_SIZE) },
    path,
    schema,
  })

  if (page * SONARQUBE.PAGE_SIZE >= total) {
    return findings
  }

  return [...findings, ...(await readPages({ page: page + 1, parameters, path, schema }))]
}

const readSonarQubeFindings = async (scope: Sonarqube["parameters"]): Promise<readonly SonarQubeFinding[]> => {
  const [issues, hotspots] = await Promise.all([
    readPages({
      parameters: { ...scope, componentKeys: SONARQUBE.PROJECT_KEY, issueStatuses: SONARQUBE.OPEN_ISSUES },
      path: "issues/search",
      schema: sonarqubeZodSchemas.issues,
    }),
    readPages({
      parameters: { ...scope, projectKey: SONARQUBE.PROJECT_KEY, status: SONARQUBE.OPEN_HOTSPOTS },
      path: "hotspots/search",
      schema: sonarqubeZodSchemas.hotspots,
    }),
  ])

  return [...issues, ...hotspots]
}

const readQualityGates = async ({ commit, ref }: Pick<Sonarqube["target"], "commit" | "ref">): Promise<readonly string[]> => {
  const parameters = { project: SONARQUBE.PROJECT_KEY }
  const [{ branches }, { pullRequests }] = await Promise.all([
    requestSonarQube({ parameters, path: "project_branches/list", schema: sonarqubeZodSchemas.branches }),
    requestSonarQube({ parameters, path: "project_pull_requests/list", schema: sonarqubeZodSchemas.pullRequests }),
  ])
  const analyses = [
    ...branches.map((branch) => ({
      commit: branch.commit.sha,
      gate: branch.status.qualityGateStatus,
      ref: `refs/heads/${branch.name}`,
    })),
    ...pullRequests.map((pullRequest) => ({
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
}: Pick<Sonarqube["target"], "commit" | "ref"> & { readonly attempts: number }): Promise<readonly string[]> => {
  const gates = await readQualityGates({ commit, ref })

  if (gates.length === 0 && attempts > 1) {
    await wait(SONARQUBE.WAIT.INTERVAL_MS)

    return awaitQualityGates({ attempts: attempts - 1, commit, ref })
  }

  return gates
}

export const sonarQubeReport = async ({ commit, name, ref, scope }: Sonarqube["target"]) => {
  const gates = await awaitQualityGates({ attempts: SONARQUBE.WAIT.ATTEMPTS, commit, ref })

  if (gates.length === 0) {
    return { passed: false, text: `SonarQube Cloud has not read ${commit}, the last pushed commit of ${name}. Run this again later.` }
  }

  const findings = await readSonarQubeFindings(scope)
  const lines = findings.map(({ file, line, message, rule }) => `${file}:${line} ${rule} ${message}`)

  return {
    passed: findings.length === 0 && !gates.includes(SONARQUBE.FAILED_GATE),
    text: [...lines, `SonarQube Cloud read ${name}. Findings: ${findings.length}. Quality gate: ${gates.join(", ")}.`].join("\n"),
  }
}
