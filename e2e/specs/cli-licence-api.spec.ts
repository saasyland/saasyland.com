import { type APIRequestContext, expect } from "@playwright/test"
import { STACK_DEFAULTS } from "@saasyland/stack"
import {
  ACTIVATION_KIND,
  API_BASE_PATH,
  API_ENDPOINT,
  API_ERROR,
  API_HEADER,
  type Api,
  CI_REPOSITORY_VARIABLE,
  HTTP_METHOD,
  JSON_MEDIA_TYPE,
  RATE_LIMIT,
  apiRequest,
  ciRepository,
  deriveMachineId,
  readApiResponse,
} from "@saasyland/stack/api"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { bundleObjectKey } from "~/src/modules/license/license.bundles"
import {
  BUNDLE_CONTENT_TYPE,
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_API_BODY_MAX_BYTES,
  LICENSE_API_RETRY_AFTER_SECONDS,
  LICENSE_TIER,
} from "~/src/modules/license/license.constants"

import { TEST_BUNDLE, TEST_CLI_LICENSES } from "~/e2e/data/licenses"
import { ownAddress } from "~/e2e/fixtures/address"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, fromAddress, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { buyLicense, cutOffPolar } from "~/e2e/fixtures/license"
import { test as base } from "~/e2e/fixtures/origin"
import { EVERY_STACK_ANSWER } from "~/e2e/fixtures/stack-answers"

type CliTestLicense = (typeof TEST_CLI_LICENSES)[number]

interface CliMachine {
  readonly connection: Api["connection"]
  readonly license: CliTestLicense
}

const UNKNOWN_KEY = "SAASYLAND-00000000-0000-4000-8000-000000000000"
const SEEDED_MACHINES = 1
const UNRELEASED_VERSION = "9.9.9"
const UNKNOWN_PATH = "/licence"
const ACTIVATION = CLI_ACTIVATION

const RETRY_AFTER_SECONDS = /^[1-9]\d*$/u

const freshLicenceKey = async ({ origin, request }: { readonly origin: string; readonly request: APIRequestContext }): Promise<string> => {
  const { userId } = await signUpBuyer(origin)
  const { key } = await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })

  return key
}

const repeat = <Result>({ send, times }: { readonly send: () => Promise<Result>; readonly times: number }): Promise<Result[]> =>
  Promise.all(Array.from({ length: times }, () => send()))

const summary = ({
  cliTestLicense: { tier },
  machinesUsed,
}: {
  readonly cliTestLicense: CliTestLicense
  readonly machinesUsed: number
}): Api["license"] => ({
  machineLimit: LICENSE_ACTIVATION_LIMITS[tier],
  machinesUsed,
  tier,
})

const test = base.extend<{ cliMachine: CliMachine }>({
  cliMachine: async ({ origin }, runWith, { parallelIndex }) => {
    const license = TEST_CLI_LICENSES[parallelIndex]
    assert.ok(license, `e2e/data/licenses.ts seeds no CLI licence for parallel worker ${String(parallelIndex)}`)
    const machine = await deriveMachineId(ACTIVATION_KIND.MACHINE, [crypto.randomUUID()])
    const connection = { credentials: { key: license.key, machine }, origin }

    await runWith({ connection, license })

    const read = await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })
    assert.ok(read.success)

    const held = read.data.machines.find(({ current }) => current)
    if (held) {
      expect(
        await sendToApi({ connection, endpoint: API_ENDPOINT.DEACTIVATE, input: { params: { activationId: held.id } } }),
      ).toMatchObject({ success: true })
    }
  },
})

test.describe("CLI licence API", () => {
  test("activates, reuses, validates and releases a machine for the CLI through the Worker", async ({ cliMachine }) => {
    const { connection, license } = cliMachine

    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })).toMatchObject({
      data: {
        license: summary({ cliTestLicense: license, machinesUsed: SEEDED_MACHINES }),
        machines: [{ current: false, id: license.activation.id }],
      },
    })

    const created = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: ACTIVATION })
    assert.ok(created.success)
    expect(created.data.license).toStrictEqual(summary({ cliTestLicense: license, machinesUsed: SEEDED_MACHINES + 1 }))
    const { activationId } = created.data
    const activation = { params: { activationId } }

    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: ACTIVATION })).toMatchObject({ data: { activationId } })
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.VALIDATE, input: activation })).toMatchObject({ success: true })
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.DEACTIVATE, input: activation })).toMatchObject({
      data: { license: summary({ cliTestLicense: license, machinesUsed: SEEDED_MACHINES }) },
    })
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.VALIDATE, input: activation })).toStrictEqual({
      failure: { code: API_ERROR.ACTIVATION_NOT_FOUND },
      success: false,
    })
  })

  test("signs a URL to a release's bundle that the Worker serves with the digest and size it promised", async ({ cliMachine, origin }) => {
    const { connection } = cliMachine
    const archive = readFileSync(join(TEST_BUNDLE.fixture, bundleObjectKey(TEST_BUNDLE.version)))
    const created = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: ACTIVATION })
    assert.ok(created.success)
    const params = { activationId: created.data.activationId }

    const bundle = await sendToApi({
      connection,
      endpoint: API_ENDPOINT.BUNDLE,
      input: { body: { answers: STACK_DEFAULTS, version: TEST_BUNDLE.version }, params },
    })
    const unreleased = await sendToApi({
      connection,
      endpoint: API_ENDPOINT.BUNDLE,
      input: { body: { answers: STACK_DEFAULTS, version: UNRELEASED_VERSION }, params },
    })

    assert.ok(bundle.success)
    expect(bundle.data).toMatchObject({ sha256: createHash("sha256").update(gunzipSync(archive)).digest("hex"), size: archive.byteLength })
    expect(unreleased).toStrictEqual({ failure: { code: API_ERROR.VERSION_NOT_FOUND, version: UNRELEASED_VERSION }, success: false })
    const signed = new URL(bundle.data.url)
    expect(signed.protocol).toBe("https:")
    const download = await fetch(new URL(signed.pathname, origin))
    expect(download.status).toBe(HTTP_STATUS.OK)
    expect(download.headers.get("content-type")).toBe(BUNDLE_CONTENT_TYPE)
    expect(Buffer.from(await download.arrayBuffer()).equals(archive)).toBe(true)
    const tampered = await fetch(new URL(signed.pathname.replace(TEST_BUNDLE.version, "0.0.1"), origin))
    expect(tampered.status).toBe(HTTP_STATUS.FORBIDDEN)
  })

  test("refuses a key the site never issued", async ({ origin }) => {
    const machine = await deriveMachineId(ACTIVATION_KIND.MACHINE, [crypto.randomUUID()])

    expect(
      await sendToApi({ connection: { credentials: { key: UNKNOWN_KEY, machine }, origin }, endpoint: API_ENDPOINT.LICENSE, input: {} }),
    ).toStrictEqual({
      failure: { code: API_ERROR.INVALID_LICENSE_KEY },
      success: false,
    })
  })

  test("refuses the machine after the tier's limit with activationLimitReached and the machines that hold the slots", async ({
    origin,
    request,
  }) => {
    const key = await freshLicenceKey({ origin, request })
    const limit = LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE]
    for (let used = 1; used <= limit; used += 1) {
      expect(
        await sendToApi({ connection: await machineConnection({ key, origin }), endpoint: API_ENDPOINT.ACTIVATE, input: ACTIVATION }),
      ).toMatchObject({
        data: { license: { machinesUsed: used } },
        success: true,
      })
    }

    const refused = await sendToApi({
      connection: await machineConnection({ key, origin }),
      endpoint: API_ENDPOINT.ACTIVATE,
      input: ACTIVATION,
    })

    expect(refused).toMatchObject({
      failure: { code: API_ERROR.ACTIVATION_LIMIT_REACHED, license: { machineLimit: limit, machinesUsed: limit, tier: LICENSE_TIER.CORE } },
      success: false,
    })
    assert.ok(!refused.success && refused.failure.code === API_ERROR.ACTIVATION_LIMIT_REACHED)
    expect(refused.failure.machines).toHaveLength(limit)
  })

  test("keeps one slot for a CI machine named by its repository on every run, and gives another repository its own", async ({
    origin,
    request,
  }) => {
    const key = await freshLicenceKey({ origin, request })
    const ciRun = async (name: string) => {
      const repository = ciRepository({ [CI_REPOSITORY_VARIABLE]: name })
      assert.ok(repository)
      const connection = { credentials: { key, machine: await deriveMachineId(ACTIVATION_KIND.CI, repository.identity) }, origin }

      return sendToApi({
        connection,
        endpoint: API_ENDPOINT.ACTIVATE,
        input: { body: { ...ACTIVATION.body, kind: ACTIVATION_KIND.CI, label: repository.name } },
      })
    }

    const first = await ciRun("acme/storefront")
    const rerun = await ciRun("acme/storefront")
    const other = await ciRun("acme/dashboard")

    assert.ok(first.success && rerun.success && other.success)
    expect(first.data.license.machinesUsed).toBe(1)
    expect(rerun.data).toStrictEqual(first.data)
    expect(other.data.activationId).not.toBe(first.data.activationId)
    expect(other.data.license.machinesUsed).toBe(2)
  })

  test("refuses requests over the limit for one address or one key with rateLimited and a Retry-After", async ({ origin, request }) => {
    const address = ownAddress()
    const unknown = {
      credentials: {
        key: `SAASYLAND-${crypto.randomUUID()}`,
        machine: await deriveMachineId(ACTIVATION_KIND.MACHINE, [crypto.randomUUID()]),
      },
      origin,
    }
    const fromOneAddress = () => fetch(fromAddress({ address, request: apiRequest(API_ENDPOINT.LICENSE, {}, unknown) }))

    const allowed = await repeat({
      send: async () => readApiResponse(API_ENDPOINT.LICENSE, await fromOneAddress()),
      times: RATE_LIMIT.REQUESTS_PER_ADDRESS,
    })
    const overAddress = await fromOneAddress()

    expect(allowed).toStrictEqual(Array.from(allowed, () => ({ failure: { code: API_ERROR.INVALID_LICENSE_KEY }, success: false })))
    expect(overAddress.headers.get(API_HEADER.RETRY_AFTER)).toMatch(RETRY_AFTER_SECONDS)
    expect(await readApiResponse(API_ENDPOINT.LICENSE, overAddress)).toMatchObject({
      failure: { code: API_ERROR.RATE_LIMITED },
      success: false,
    })

    const connection = await machineConnection({ key: await freshLicenceKey({ origin, request }), origin })
    const fromAnyAddress = () => fetch(fromAddress({ request: apiRequest(API_ENDPOINT.LICENSE, {}, connection) }))

    const answered = await repeat({
      send: async () => readApiResponse(API_ENDPOINT.LICENSE, await fromAnyAddress()),
      times: RATE_LIMIT.REQUESTS_PER_LICENSE_KEY,
    })
    const overKey = await fromAnyAddress()

    expect(answered.map(({ success }) => success)).toStrictEqual(answered.map(() => true))
    expect(overKey.headers.get(API_HEADER.RETRY_AFTER)).toMatch(RETRY_AFTER_SECONDS)
    expect(await readApiResponse(API_ENDPOINT.LICENSE, overKey)).toMatchObject({
      failure: { code: API_ERROR.RATE_LIMITED },
      success: false,
    })
  })

  test("refuses a malformed request with invalidRequest", async ({ cliMachine }) => {
    const valid = apiRequest(API_ENDPOINT.ACTIVATE, ACTIVATION, cliMachine.connection)
    const malformed = [
      JSON.stringify({ ...ACTIVATION.body, kind: "laptop" }),
      "{",
      JSON.stringify(ACTIVATION.body).padEnd(LICENSE_API_BODY_MAX_BYTES + 1, " "),
    ]

    for (const body of malformed) {
      const request = new Request(valid, { body, method: valid.method })
      const response = await fetch(fromAddress({ request }))
      expect(await readApiResponse(API_ENDPOINT.ACTIVATE, response)).toMatchObject({
        failure: { code: API_ERROR.INVALID_REQUEST },
        success: false,
      })
    }
  })

  test("answers invalidRequest in JSON on a path the contract does not name", async ({ origin }) => {
    for (const method of [HTTP_METHOD.GET, HTTP_METHOD.POST]) {
      const request = new Request(new URL(`${API_BASE_PATH}${UNKNOWN_PATH}`, origin), { method })
      const response = await fetch(fromAddress({ request }))

      expect(response.headers.get(API_HEADER.CONTENT_TYPE)).toBe(JSON_MEDIA_TYPE)
      expect(await readApiResponse(API_ENDPOINT.LICENSE, response)).toMatchObject({
        failure: { code: API_ERROR.INVALID_REQUEST },
        success: false,
      })
    }
  })

  test("answers serviceUnavailable with a Retry-After when Polar cannot be reached", async ({ origin, request }) => {
    const key = await freshLicenceKey({ origin, request })
    await cutOffPolar({ key, request })

    const connection = await machineConnection({ key, origin })
    const response = await fetch(fromAddress({ request: apiRequest(API_ENDPOINT.LICENSE, {}, connection) }))

    expect(response.headers.get(API_HEADER.RETRY_AFTER)).toBe(String(LICENSE_API_RETRY_AFTER_SECONDS))
    expect(await readApiResponse(API_ENDPOINT.LICENSE, response)).toStrictEqual({
      failure: { code: API_ERROR.SERVICE_UNAVAILABLE, retryAfterSeconds: LICENSE_API_RETRY_AFTER_SECONDS },
      success: false,
    })
  })

  test("signs a bundle for every answer the published CLI can send, not only the defaults", async ({ origin, request }) => {
    const connection = await machineConnection({ key: await freshLicenceKey({ origin, request }), origin })
    const activated = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: ACTIVATION })
    assert.ok(activated.success)
    const params = { activationId: activated.data.activationId }

    const bundles = await Promise.all(
      EVERY_STACK_ANSWER.map(async (answers) => ({
        answers,
        bundle: await sendToApi({
          connection,
          endpoint: API_ENDPOINT.BUNDLE,
          input: { body: { answers, version: TEST_BUNDLE.version }, params },
        }),
      })),
    )

    expect(bundles.filter(({ bundle }) => !bundle.success)).toEqual([])
  })
})
