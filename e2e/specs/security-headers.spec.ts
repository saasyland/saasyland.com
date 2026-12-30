import type { APIRequestContext, APIResponse } from "@playwright/test"
import assert from "node:assert/strict"
import { readdir } from "node:fs/promises"

import { BUILD } from "~/src/modules/_core/constants/build"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SECURITY } from "~/src/modules/_core/constants/security"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { clientHeaders } from "~/e2e/fixtures/address"
import { startHttpsProxy } from "~/e2e/fixtures/https-proxy"
import { SERVER_FUNCTION_HEADER, SERVER_FUNCTION_PATH, SESSION_FUNCTION, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { expect, test } from "~/e2e/fixtures/test"
import { ROUTES } from "~/src/routes"

const CLIENT_ASSETS = `${BUILD.CLIENT_DIRECTORY}/${STATIC_FILES.DIRECTORY.BUILD}`
const REFUSED = "Forbidden"
const DIRECTIVE_SEPARATOR = "; "

const expectSecurityHeaders = ({ label, response }: { readonly label: string; readonly response: APIResponse }): void => {
  const headers = response.headers()
  for (const [name, value] of Object.entries(SECURITY.HEADERS)) {
    if (name === SECURITY.HEADER.CONTENT_SECURITY_POLICY) {
      expect(headers[name.toLowerCase()]?.split(DIRECTIVE_SEPARATOR), `${label}: ${name}`).toStrictEqual(
        expect.arrayContaining(value.split(DIRECTIVE_SEPARATOR)),
      )
    } else {
      expect(headers[name.toLowerCase()], `${label}: ${name}`).toBe(value)
    }
  }
}

const responsesOf = async (request: APIRequestContext) => {
  const files = await readdir(CLIENT_ASSETS)
  const script = files.find((file) => file.endsWith(".js"))
  assert.ok(script)

  return [
    { label: "a prerendered page", response: await request.get("/"), status: HTTP.STATUS.OK },
    { label: "a page rendered on request", response: await request.get(ROUTES.COURSES.INDEX), status: HTTP.STATUS.OK },
    { label: "a missing page", response: await request.get("/this-page-does-not-exist"), status: HTTP.STATUS.NOT_FOUND },
    {
      label: "an auth API answer",
      response: await request.get(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}`),
      status: HTTP.STATUS.OK,
    },
    { label: "a refused server function", response: await request.post(`${SERVER_FUNCTION_PATH}refused`), status: HTTP.STATUS.FORBIDDEN },
    { label: "a static file", response: await request.get(ROUTES.ROBOTS_TXT), status: HTTP.STATUS.OK },
    { label: "a hashed script", response: await request.get(`${STATIC_FILES.PATH_PREFIX.BUILD}${script}`), status: HTTP.STATUS.OK },
    {
      label: "a hashed script the build did not write",
      response: await request.get(`${STATIC_FILES.PATH_PREFIX.BUILD}missing-${script}`),
      status: HTTP.STATUS.NOT_FOUND,
    },
  ]
}

test("every response carries X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Cross-Origin-Opener-Policy and Permissions-Policy", async ({
  request,
}) => {
  for (const { label, response, status } of await responsesOf(request)) {
    expect(response.status(), label).toBe(status)
    expectSecurityHeaders({ label, response })
  }
})

test("every response over HTTPS carries Strict-Transport-Security", async ({ origin, playwright }) => {
  await using proxy = await startHttpsProxy(origin)
  await using overHttps = await playwright.request.newContext({ baseURL: proxy.origin, ignoreHTTPSErrors: true })

  for (const { label, response, status } of await responsesOf(overHttps)) {
    expect(new URL(response.url()).protocol, label).toBe("https:")
    expect(response.status(), label).toBe(status)
    expect(response.headers()[SECURITY.HEADER.STRICT_TRANSPORT_SECURITY.toLowerCase()], label).toBe(
      SECURITY.HTTPS_HEADERS[SECURITY.HEADER.STRICT_TRANSPORT_SECURITY],
    )
    expectSecurityHeaders({ label, response })
  }
})

test("a server function answers a request from this site and refuses one from another site, a sibling subdomain included", async ({
  origin,
  request,
}) => {
  const { id, method } = await builtServerFunction(SESSION_FUNCTION)
  const call = async (headers: Record<string, string>) => {
    const response = await request.fetch(`${SERVER_FUNCTION_PATH}${id}`, {
      headers: { ...clientHeaders(), ...SERVER_FUNCTION_HEADER, ...headers },
      method,
    })

    return { body: await response.text(), status: response.status() }
  }

  const answered = await Array.fromAsync([{ Origin: origin, "Sec-Fetch-Site": "same-origin" }, { Origin: origin }], call)

  expect(answered.map(({ status }) => status)).toStrictEqual([HTTP.STATUS.OK, HTTP.STATUS.OK])

  const foreign = [
    { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
    { "Sec-Fetch-Site": "same-site" },
    { Origin: "https://evil.example" },
    {},
  ]

  expect(await Array.fromAsync(foreign, call)).toStrictEqual(foreign.map(() => ({ body: REFUSED, status: HTTP.STATUS.FORBIDDEN })))
})
