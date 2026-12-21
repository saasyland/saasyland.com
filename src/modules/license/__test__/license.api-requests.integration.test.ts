import { API_ENDPOINT, API_ERROR, API_HEADER, API_ROUTE, HTTP_METHOD, JSON_MEDIA_TYPE, readApiResponse } from "@saasyland/stack/api"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { CONTENT_LENGTH_HEADER, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import {
  STUDIO,
  STUDIO_ACTIVATION,
  buy,
  exchange,
  expectInvalid,
  rawRequest,
  signedHeaders,
} from "~/src/modules/license/__test__/fixtures/license-api"
import { licenseApiHandlers } from "~/src/modules/license/license.api"
import { LICENSE_API_BODY_MAX_BYTES } from "~/src/modules/license/license.constants"

const PAST_THE_BODY_LIMIT = LICENSE_API_BODY_MAX_BYTES + 1

const paddedActivation = (bytes: number): string => JSON.stringify(STUDIO_ACTIVATION.body).padEnd(bytes, " ")

const activationOf = ({ body, headers }: { readonly body: string; readonly headers: Record<string, string> }): Request =>
  rawRequest({ init: { body, headers, method: HTTP_METHOD.POST }, route: API_ROUTE.ACTIVATIONS })

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the size of a request body", () => {
  it("refuses a body that declares more bytes than the limit, without reading it or asking Polar", async () => {
    const { key } = await buy()
    const polarRequests = vi.spyOn(globalThis, "fetch")
    const body = paddedActivation(PAST_THE_BODY_LIMIT)
    const request = activationOf({
      body,
      headers: { ...signedHeaders({ key, machine: STUDIO }), [CONTENT_LENGTH_HEADER]: String(body.length) },
    })

    const { result } = await exchange({ endpoint: API_ENDPOINT.ACTIVATE, handler: licenseApiHandlers.activate, request })

    expectInvalid({ paths: ["body"], result })

    expect(request.bodyUsed).toBe(false)
    expect(polarRequests).not.toHaveBeenCalled()
  })

  it("stops reading a body that runs past the limit without declaring its length, without asking Polar", async () => {
    const { key } = await buy()
    const polarRequests = vi.spyOn(globalThis, "fetch")
    const request = activationOf({ body: paddedActivation(PAST_THE_BODY_LIMIT), headers: signedHeaders({ key, machine: STUDIO }) })

    const { result } = await exchange({ endpoint: API_ENDPOINT.ACTIVATE, handler: licenseApiHandlers.activate, request })

    expect(request.headers.has(CONTENT_LENGTH_HEADER)).toBe(false)

    expectInvalid({ paths: ["body"], result })

    expect(polarRequests).not.toHaveBeenCalled()
  })

  it("reads a body of exactly the limit", async () => {
    const { key } = await buy()
    const body = paddedActivation(LICENSE_API_BODY_MAX_BYTES)
    const request = activationOf({
      body,
      headers: { ...signedHeaders({ key, machine: STUDIO }), [CONTENT_LENGTH_HEADER]: String(body.length) },
    })

    const { result } = await exchange({ endpoint: API_ENDPOINT.ACTIVATE, handler: licenseApiHandlers.activate, request })

    expect(result).toMatchObject({ status: HTTP_STATUS.CREATED, success: true })
  })
})

describe("a path the contract does not name", () => {
  it("answers invalidRequest as JSON, which the contract's client reads as a refusal", async () => {
    const response = licenseApiHandlers.unknown()

    expect(response.headers.get(API_HEADER.CONTENT_TYPE)).toBe(JSON_MEDIA_TYPE)

    expectInvalid({ paths: ["url"], result: await readApiResponse(API_ENDPOINT.LICENSE, response) })
  })

  it.each(Object.entries(API_ENDPOINT))("answers with an error that the client of %s reads as a refusal", (_name, { errors }) => {
    expect(errors).toContain(API_ERROR.INVALID_REQUEST)
  })
})
