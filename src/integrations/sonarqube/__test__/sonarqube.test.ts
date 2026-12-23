import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { sonarQubeReport } from "~/src/integrations/sonarqube/sonarqube"
import {
  SONARQUBE_API_URL,
  SONARQUBE_FAILED_GATE,
  SONARQUBE_PAGE_SIZE,
  SONARQUBE_PROJECT_KEY,
  SONARQUBE_WAIT,
} from "~/src/integrations/sonarqube/sonarqube.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import connectedMode from "~/.sonarlint/connectedMode.json"
import editorSettings from "~/.vscode/settings.json"
import { APP_GITHUB_OWNER } from "~/src/presentation/branding"

const COMMIT = "0123456789abcdef0123456789abcdef01234567"

const MAIN = { commit: COMMIT, name: "main", ref: "refs/heads/main", scope: { branch: "main" } }

const PULL_REQUEST = { commit: COMMIT, name: "pull request #7", ref: "refs/pull/7/head", scope: { pullRequest: "7" } }

const analyses = (qualityGateStatus: string) => ({
  "project_branches/list": { branches: [{ commit: { sha: COMMIT }, name: "main", status: {} }] },
  "project_pull_requests/list": { pullRequests: [{ commit: { sha: COMMIT }, key: "7", status: { qualityGateStatus } }, { key: "8" }] },
})

const ANALYSES = analyses("OK")

const NO_FINDINGS = {
  "hotspots/search": { hotspots: [], paging: { total: 0 } },
  "issues/search": { issues: [], paging: { total: 0 } },
}

const component = (file: string): string => `${SONARQUBE_PROJECT_KEY}:${file}`

const issuesOnPage = (file: string) => ({
  issues: [{ component: component(file), line: 2, message: "Fix this.", rule: "typescript:S1" }],
  paging: { total: SONARQUBE_PAGE_SIZE + 1 },
})

const answerWith = (answers: Readonly<Record<string, unknown>>) => {
  const fetcher = vi.fn<(url: string) => Promise<Response>>((url) => {
    const { pathname, searchParams } = new URL(url)
    const path = pathname.slice(new URL(`${SONARQUBE_API_URL}/`).pathname.length)
    const page = `${path}?p=${searchParams.get("p") ?? ""}`

    return Promise.resolve(Response.json(answers[page] ?? answers[path]))
  })

  vi.stubGlobal("fetch", fetcher)

  return fetcher
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe("sonarQubeReport", () => {
  it("passes when SonarQube Cloud read the pushed commit and found nothing", async () => {
    const fetcher = answerWith({ ...ANALYSES, ...NO_FINDINGS })

    await expect(sonarQubeReport(PULL_REQUEST)).resolves.toStrictEqual({
      passed: true,
      text: "SonarQube Cloud read pull request #7. Findings: 0. Quality gate: OK.",
    })

    const searches = fetcher.mock.calls.map(([url]) => new URL(url)).filter(({ pathname }) => pathname.endsWith("/search"))

    expect(searches.map(({ searchParams }) => searchParams.get("pullRequest"))).toStrictEqual(["7", "7"])
  })

  it("fails with the place, the rule and the message of every issue and security hotspot", async () => {
    answerWith({
      ...ANALYSES,
      "hotspots/search": {
        hotspots: [
          { component: component("src/lib/random.ts"), line: 4, message: "Is this random number safe?", ruleKey: "typescript:S2245" },
        ],
        paging: { total: 1 },
      },
      "issues/search": {
        issues: [{ component: component("src/lib/empty.ts"), message: "Remove this empty file.", rule: "typescript:S1" }],
        paging: { total: 1 },
      },
    })

    await expect(sonarQubeReport(MAIN)).resolves.toStrictEqual({
      passed: false,
      text: [
        "src/lib/empty.ts:1 typescript:S1 Remove this empty file.",
        "src/lib/random.ts:4 typescript:S2245 Is this random number safe?",
        "SonarQube Cloud read main. Findings: 2. Quality gate: NONE.",
      ].join("\n"),
    })
  })

  it("fails when the quality gate failed, even without a finding", async () => {
    answerWith({ ...analyses(SONARQUBE_FAILED_GATE), ...NO_FINDINGS })

    await expect(sonarQubeReport(PULL_REQUEST)).resolves.toStrictEqual({
      passed: false,
      text: "SonarQube Cloud read pull request #7. Findings: 0. Quality gate: ERROR.",
    })
  })

  it("reads every page of the issues", async () => {
    answerWith({ ...ANALYSES, ...NO_FINDINGS, "issues/search?p=1": issuesOnPage("a.ts"), "issues/search?p=2": issuesOnPage("b.ts") })

    const { text } = await sonarQubeReport(MAIN)

    expect(text.split("\n")).toStrictEqual([
      "a.ts:2 typescript:S1 Fix this.",
      "b.ts:2 typescript:S1 Fix this.",
      "SonarQube Cloud read main. Findings: 2. Quality gate: NONE.",
    ])
  })

  it("waits until SonarQube Cloud has read the pushed commit", async () => {
    const fetcher = answerWith({ ...ANALYSES, ...NO_FINDINGS })

    fetcher.mockResolvedValueOnce(Response.json({ branches: [] })).mockResolvedValueOnce(Response.json({ pullRequests: [] }))

    const report = sonarQubeReport(PULL_REQUEST)

    await vi.advanceTimersByTimeAsync(SONARQUBE_WAIT.INTERVAL_MS)

    await expect(report).resolves.toMatchObject({ passed: true })
  })

  it.each([
    { commit: "f".repeat(COMMIT.length), ref: PULL_REQUEST.ref },
    { commit: COMMIT, ref: "refs/pull/8/head" },
    { commit: COMMIT, ref: "refs/pull/9/head" },
  ])("fails when it never reads $commit of $ref, so an old result never passes for a new commit", async ({ commit, ref }) => {
    answerWith({ ...ANALYSES, ...NO_FINDINGS })

    const report = sonarQubeReport({ ...PULL_REQUEST, commit, ref })

    await vi.advanceTimersByTimeAsync(SONARQUBE_WAIT.INTERVAL_MS * (SONARQUBE_WAIT.ATTEMPTS - 1))

    await expect(report).resolves.toStrictEqual({
      passed: false,
      text: `SonarQube Cloud has not read ${commit}, the last pushed commit of pull request #7. Run this again later.`,
    })
  })

  it("throws when SonarQube Cloud answers with an error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<() => Promise<Response>>(() => Promise.resolve(new Response("", { status: HTTP_STATUS.NOT_FOUND }))),
    )

    await expect(sonarQubeReport(MAIN)).rejects.toThrow(`answered ${String(HTTP_STATUS.NOT_FOUND)} to project_`)
  })
})

describe(".sonarlint/connectedMode.json", () => {
  it("connects the editor to the project whose findings the command reads", () => {
    expect(connectedMode).toStrictEqual({ projectKey: SONARQUBE_PROJECT_KEY, region: "EU", sonarCloudOrganization: APP_GITHUB_OWNER })
  })
})

describe(".vscode/settings.json", () => {
  it("links the folder to the same project through a connection named after the organization", () => {
    expect(editorSettings["sonarlint.connectedMode.project"]).toStrictEqual({
      connectionId: APP_GITHUB_OWNER,
      projectKey: SONARQUBE_PROJECT_KEY,
    })
  })
})
