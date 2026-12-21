import { type TestInfo, expect } from "@playwright/test"
import { API_ENDPOINT } from "@saasyland/stack/api"
import { CREDENTIALS_STORE, EXIT_CODE } from "@saasyland/stack/cli"
import assert from "node:assert/strict"

import { LICENSE_ACTIVATION_LIMITS, LICENSE_TIER } from "~/src/modules/license/license.constants"

import { CLI_COMMAND } from "~/src/data/cli"

import { CLI_ERROR, CLI_RESULT, type Machine, createMachine, runCli, storedCredentials } from "~/e2e/deployed/cli"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { buyLicense } from "~/e2e/fixtures/license"
import { test } from "~/e2e/fixtures/origin"

const TIER = LICENSE_TIER.CORE
const LIMIT = LICENSE_ACTIVATION_LIMITS[TIER]
const LABEL = "Published CLI workstation"

const machine = ({
  name,
  origin,
  testInfo,
}: {
  readonly origin: string
  readonly name: string
  readonly testInfo: TestInfo
}): Promise<Machine> =>
  createMachine({
    apiUrl: origin,
    home: testInfo.outputPath("machines", name),
    npmCache: testInfo.outputPath("npm-cache"),
    project: testInfo.project.name,
  })

test.describe("published CLI", () => {
  test("activates with the key and writes its credentials, whoami shows the machine, and deactivate frees the slot and removes them", async ({
    origin,
    request,
  }, testInfo) => {
    const { userId } = await signUpBuyer(origin)
    const { key } = await buyLicense({ purchase: { tier: TIER, userId }, request })
    const workstation = await machine({ name: "workstation", origin, testInfo })

    const activated = await runCli({ inputs: [CLI_COMMAND.ACTIVATE, key, "--label", LABEL], machine: workstation })

    expect(activated).toMatchObject({
      exitCode: EXIT_CODE.SUCCESS,
      output: { license: { machineLimit: LIMIT, machinesUsed: 1, tier: TIER }, result: CLI_RESULT.ACTIVATED },
    })
    const stored = await storedCredentials(workstation)
    assert.ok(stored)
    expect(stored).toMatchObject({ credentials: { key }, mode: CREDENTIALS_STORE.FILE_MODE })
    const { activationId } = stored.credentials
    expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
      exitCode: EXIT_CODE.SUCCESS,
      output: { activationId, machines: [{ current: true, id: activationId, label: LABEL }], result: CLI_RESULT.LICENSE_ACTIVE },
    })

    expect(await runCli({ inputs: [CLI_COMMAND.DEACTIVATE], machine: workstation })).toMatchObject({
      exitCode: EXIT_CODE.SUCCESS,
      output: { activationId, license: { machinesUsed: 0 }, result: CLI_RESULT.DEACTIVATED },
    })
    expect(await storedCredentials(workstation)).toBeUndefined()
    expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
      exitCode: EXIT_CODE.NO_PERMISSION,
      output: { reason: CLI_ERROR.NOT_ACTIVATED },
    })
  })

  test("is refused the machine after the tier's limit with activationLimitReached and stores no credentials", async ({
    origin,
    request,
  }, testInfo) => {
    const { userId } = await signUpBuyer(origin)
    const { key } = await buyLicense({ purchase: { tier: TIER, userId }, request })
    for (let used = 1; used <= LIMIT; used += 1) {
      expect(
        await sendToApi({ connection: await machineConnection({ key, origin }), endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION }),
      ).toMatchObject({ success: true })
    }

    const overflow = await machine({ name: "overflow", origin, testInfo })

    expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE, key, "--label", LABEL], machine: overflow })).toMatchObject({
      exitCode: EXIT_CODE.NO_PERMISSION,
      output: {
        api: { code: CLI_ERROR.ACTIVATION_LIMIT_REACHED, license: { machineLimit: LIMIT, machinesUsed: LIMIT, tier: TIER } },
        reason: CLI_ERROR.ACTIVATION_LIMIT_REACHED,
      },
    })
    expect(await storedCredentials(overflow)).toBeUndefined()
  })

  test("loses the key of a refunded licence, refused with licenseRefunded, and removes its credentials", async ({
    origin,
    request,
  }, testInfo) => {
    const { userId } = await signUpBuyer(origin)
    const { key, refund } = await buyLicense({ purchase: { tier: TIER, userId }, request })
    const workstation = await machine({ name: "workstation", origin, testInfo })
    expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE, key, "--label", LABEL], machine: workstation })).toMatchObject({
      exitCode: EXIT_CODE.SUCCESS,
    })
    expect(await storedCredentials(workstation)).toMatchObject({ credentials: { key }, mode: CREDENTIALS_STORE.FILE_MODE })

    await refund()

    expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
      exitCode: EXIT_CODE.NO_PERMISSION,
      output: { reason: CLI_ERROR.LICENSE_REFUNDED },
    })
    expect(await storedCredentials(workstation)).toBeUndefined()
  })
})
