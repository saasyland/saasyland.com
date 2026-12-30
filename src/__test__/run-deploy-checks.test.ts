import { describe, expect, it } from "vite-plus/test"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { readJson } from "~/src/lib/programs/read-json"
import { present } from "~/src/lib/testing/lib/present"

import { deployChecks } from "~/scripts/run-deploy-checks"

const DEPLOYED_ENVIRONMENTS = [ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION]

const { scripts } = readJson({ path: "package.json", schema: checksZodSchemas.packageManifest })

describe(deployChecks, () => {
  it("runs every package script named <name>:verify:<environment> for that environment and nothing else", () => {
    const declared = {
      "build:preview": "vp build",
      "polar:verify:development": "bun scripts/verify-polar.ts development",
      "polar:verify:preview": "bun scripts/verify-polar.ts preview",
      "reports:verify:preview": "bun scripts/verify-reports.ts preview",
      "reports:verify:production": "bun scripts/verify-reports.ts production",
      "verify:preview": "bun scripts/verify.ts preview",
    }

    expect(deployChecks({ environment: ENVIRONMENT.NAME.PREVIEW, scripts: declared })).toStrictEqual([
      "polar:verify:preview",
      "reports:verify:preview",
    ])
    expect(deployChecks({ environment: ENVIRONMENT.NAME.PRODUCTION, scripts: declared })).toStrictEqual(["reports:verify:production"])
  })

  it.each(DEPLOYED_ENVIRONMENTS)("finds at least one check for %s among the project's scripts", (environment) => {
    expect(deployChecks({ environment, scripts })).not.toStrictEqual([])
  })

  it.each(DEPLOYED_ENVIRONMENTS)("runs the checks for %s after the secrets and before the build", (environment) => {
    expect(scripts[`deploy:${environment}`]).toMatch(
      new RegExp(
        [
          `^bun scripts/prepare-deploy-secrets\\.ts ${environment}`,
          `bun scripts/run-deploy-checks\\.ts ${environment}`,
          `bun run build:${environment} `,
        ].join(" && "),
        "u",
      ),
    )
  })

  it.each(DEPLOYED_ENVIRONMENTS)("leaves the checks out of the %s deploy script itself", (environment) => {
    expect(
      deployChecks({ environment, scripts }).filter((check) => present(scripts[`deploy:${environment}`]).includes(check)),
    ).toStrictEqual([])
  })
})
