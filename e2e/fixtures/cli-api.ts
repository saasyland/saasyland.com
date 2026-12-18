import { ACTIVATION_KIND, type Api, PLATFORM, apiRequest, deriveMachineId, readApiResponse } from "@saasyland/stack/api"
import type * as zod from "zod"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

interface Endpoint<Input extends zod.ZodType, Output extends zod.ZodType> {
  readonly errors: readonly Api["errorCode"][]
  readonly method: Api["httpMethod"]
  readonly request: Input
  readonly response: Output
  readonly route: string
  readonly statuses: readonly number[]
}

export const CLI_ACTIVATION = { body: { cliVersion: "0.1.0", kind: ACTIVATION_KIND.MACHINE, label: "e2e-runner", platform: PLATFORM.LINUX } }

export const fromAddress = ({ address = ownAddress(), request }: { readonly address?: string; readonly request: Request }): Request => {
  request.headers.set(IP_ADDRESS_HEADER, address)
  return request
}

export const sendToApi = async <Input extends zod.ZodType, Output extends zod.ZodType>({
  connection,
  endpoint,
  input,
}: {
  readonly connection: Api["connection"]
  readonly endpoint: Endpoint<Input, Output>
  readonly input: zod.input<Input>
}) => readApiResponse(endpoint, await fetch(fromAddress({ request: apiRequest(endpoint, input, connection) })))

export const machineConnection = async ({ baseURL, key }: { readonly baseURL: string | undefined; readonly key: string }): Promise<Api["connection"]> => ({
  credentials: { key, machine: await deriveMachineId(ACTIVATION_KIND.MACHINE, [crypto.randomUUID()]) },
  origin: String(baseURL),
})
