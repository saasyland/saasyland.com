import type { APIRequestContext, APIResponse, Page } from "@playwright/test"
import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import { join } from "node:path"
import * as zod from "zod"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { BUILD_FILES_DIRECTORY } from "~/src/modules/_core/constants/static-files"

import { SERVER_DIR } from "~/src/lib/build/build-output"

import { ownAddress } from "~/e2e/fixtures/address"

export const SERVER_FUNCTION_PATH = "/_serverFn/"

export const SERVER_FUNCTION_HEADER = { "x-tsr-serverFn": "true" }

export const SERVER_FUNCTIONS = `**${SERVER_FUNCTION_PATH}**`

export const SESSION_FUNCTION = "getCurrentSession"

const SERVER_BUILD = join(SERVER_DIR, BUILD_FILES_DIRECTORY)
const SERVER_FUNCTION_ENTRY = /id: "(?<id>[\da-f]{64}(?:_\d+)?)",\s*name: "(?<name>\w+)",\s*filename: "(?<file>[^"]+)"/gu
const GET_FUNCTION = /createServerFn\(\{ method: "GET" \}\)/u

const entrySchema = zod.object({ file: zod.string(), id: zod.string(), name: zod.string() })

const thrownErrorSchema = zod.object({ message: zod.object({ s: zod.string() }) })

const thrownSchema = zod.tuple([zod.object({ s: thrownErrorSchema })])

const serverErrorSchema = zod.object({ p: zod.object({ v: thrownSchema }) }).transform(
  ({
    p: {
      v: [error],
    },
  }) => error.s.message.s,
)

export interface ServerFunction {
  readonly file: string
  readonly id: string
  readonly method: string
  readonly name: string
}

const methodOf = async ({ file, name }: zod.infer<typeof entrySchema>): Promise<string> => {
  const source = await readFile(file, "utf8")
  const [declaration] = source.slice(source.indexOf(`export const ${name} = `)).split("\n")

  return GET_FUNCTION.test(declaration ?? "") ? "GET" : "POST"
}

export const builtServerFunctions = async (): Promise<ServerFunction[]> => {
  const built = await readdir(SERVER_BUILD)
  const files = built.filter((file) => file.endsWith(".js"))
  const chunks = await Promise.all(files.map((file) => readFile(join(SERVER_BUILD, file), "utf8")))
  const entries = chunks.flatMap((chunk) => [...chunk.matchAll(SERVER_FUNCTION_ENTRY)].map(({ groups }) => entrySchema.parse(groups)))

  return Promise.all(entries.map(async (entry) => Object.assign(entry, { method: await methodOf(entry) })))
}

export const builtServerFunction = async (name: string): Promise<ServerFunction> => {
  const serverFunctions = await builtServerFunctions()

  const found = serverFunctions.find((serverFunction) => serverFunction.name === name)
  assert.ok(found, `The build has no server function named ${name}`)

  return found
}

interface ServerFunctionCall {
  readonly address?: string
  readonly origin: string
}

export const callServerFunction = async ({
  request,
  serverFunction: { id, method },
  serverFunctionCall: { address = ownAddress(), origin },
}: {
  readonly request: APIRequestContext
  readonly serverFunction: ServerFunction
  readonly serverFunctionCall: ServerFunctionCall
}): Promise<string> => {
  const response = await request.fetch(`${SERVER_FUNCTION_PATH}${id}`, {
    headers: { [IP_ADDRESS_HEADER]: address, Origin: origin },
    method,
  })

  return response.text()
}

export const serverErrorCode = async (response: APIResponse): Promise<string> => serverErrorSchema.parse(await response.json())

export const serverFunctionRequests = (page: Page): string[] => {
  const requests: string[] = []
  page.on("request", (request) => {
    if (request.url().includes(SERVER_FUNCTION_PATH)) {
      requests.push(request.url())
    }
  })

  return requests
}

export const holdServerFunctions = async (page: Page): Promise<() => void> => {
  const held = Promise.withResolvers<void>()
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held.promise
    await route.continue()
  })

  return held.resolve
}
