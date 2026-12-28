import type { APIRequestContext, APIResponse, Page, Request } from "@playwright/test"
import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import { join } from "node:path"
import type * as zod from "zod"

import { BUILD } from "~/src/modules/_core/constants/build"
import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { ownAddress } from "~/e2e/fixtures/address"

export const SERVER_FUNCTION_PATH = "/_serverFn/"

export const SERVER_FUNCTION_HEADER = { "x-tsr-serverFn": "true" }

export const SERVER_FUNCTIONS = `**${SERVER_FUNCTION_PATH}**`

export const SESSION_FUNCTION = "getCurrentSession"

const SERVER_BUILD = join(BUILD.SERVER_DIRECTORY, STATIC_FILES.DIRECTORY.BUILD)
const SERVER_FUNCTION_ENTRY = /id: "(?<id>[\da-f]{64}(?:_\d+)?)",\s*name: "(?<name>\w+)",\s*filename: "(?<file>[^"]+)"/gu
const GET_FUNCTION = /createServerFn\(\{ method: "GET" \}\)/u

const methodOf = async ({ file, name }: zod.infer<typeof e2eZodSchemas.serverFunction>): Promise<string> => {
  const source = await readFile(file, "utf8")
  const [declaration] = source.slice(source.indexOf(`export const ${name} = `)).split("\n")

  return GET_FUNCTION.test(declaration ?? "") ? "GET" : "POST"
}

export const builtServerFunctions = async (): Promise<E2e["serverFunction"][]> => {
  const built = await readdir(SERVER_BUILD)
  const files = built.filter((file) => file.endsWith(".js"))
  const chunks = await Promise.all(files.map((file) => readFile(join(SERVER_BUILD, file), "utf8")))
  const entries = chunks.flatMap((chunk) =>
    [...chunk.matchAll(SERVER_FUNCTION_ENTRY)].map(({ groups }) => e2eZodSchemas.serverFunction.parse(groups)),
  )

  return Promise.all(entries.map(async (entry) => Object.assign(entry, { method: await methodOf(entry) })))
}

export const builtServerFunction = async (name: string): Promise<E2e["serverFunction"]> => {
  const serverFunctions = await builtServerFunctions()

  const found = serverFunctions.find((serverFunction) => serverFunction.name === name)
  assert.ok(found, `The build has no server function named ${name}`)

  return found
}

export const callServerFunction = async ({
  request,
  serverFunction: { id, method },
  serverFunctionCall: { address = ownAddress(), origin },
}: {
  readonly request: APIRequestContext
  readonly serverFunction: E2e["serverFunction"]
  readonly serverFunctionCall: {
    readonly address?: string
    readonly origin: string
  }
}): Promise<string> => {
  const response = await request.fetch(`${SERVER_FUNCTION_PATH}${id}`, {
    headers: { [HTTP.HEADER.IP_ADDRESS]: address, Origin: origin },
    method,
  })

  return response.text()
}

export const serverErrorCode = async (response: APIResponse): Promise<string> => e2eZodSchemas.serverError.parse(await response.json())

export const readCarrying = ({ marker, page }: { readonly marker: string; readonly page: Page }): Promise<Request> =>
  page.waitForRequest((request) => request.url().includes(SERVER_FUNCTION_PATH) && decodeURIComponent(request.url()).includes(marker))

export const headersWithoutCookies = (request: Request): Record<string, string> =>
  Object.fromEntries(Object.entries(request.headers()).filter(([name]) => name !== "cookie"))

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
