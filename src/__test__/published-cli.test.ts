import { describe, expect, it } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"

import { present } from "~/src/lib/testing/lib/present"

import { PINNED_CLI_SPEC, publishedCliSpec } from "~/e2e/deployed/cli"
import playwrightConfig, { DEPLOYED_PROJECT } from "~/e2e/playwright.config"
import manifest from "~/package.json" with { type: "json" }

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[a-z]+\.\d+)?$/u

describe("the published CLI the browser suite runs", () => {
  it("is the exact release of the contract package the site is built against in every project a pull request runs", () => {
    const version = manifest.dependencies[CLI.CONTRACT_PACKAGE]
    const projects = present(playwrightConfig.projects).map(({ name = "" }) => name)

    expect(version).toMatch(EXACT_VERSION)
    expect(PINNED_CLI_SPEC).toBe(`${CLI.PACKAGE}@${version}`)
    expect(projects).not.toContain(DEPLOYED_PROJECT)
    expect(projects.map((project) => publishedCliSpec(project))).toStrictEqual(projects.map(() => PINNED_CLI_SPEC))
    expect(projects).not.toStrictEqual([])
  })

  it("follows the release channel only in the post-deploy journey", () => {
    expect(publishedCliSpec(DEPLOYED_PROJECT)).toBe(CLI.RELEASE.SPEC)
    expect(CLI.RELEASE.SPEC).toBe(`${CLI.PACKAGE}@${CLI.RELEASE.CHANNEL}`)
  })
})
