import { readdir } from "node:fs/promises"

import type { APIRequestContext, APIResponse } from "@playwright/test"
import * as zod from "zod"

import { CLIENT_DIR } from "~/src/platform/build-output"

import { BUILD_FILES_DIRECTORY, BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { HTTPS_SECURITY_HEADERS, HTTP_STATUS, IP_ADDRESS_HEADER, SECURITY_HEADER, SECURITY_HEADERS } from "~/src/modules/_core/constants/api"
import { ROUTES } from "~/src/routes"
import { ownAddress } from "~/e2e/fixtures/address"
import { startHttpsProxy } from "~/e2e/fixtures/https-proxy"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { expect, test } from "~/e2e/fixtures/test"

const CLIENT_ASSETS = `${CLIENT_DIR}/${BUILD_FILES_DIRECTORY}`
const SESSION_FUNCTION = "getCurrentSession"
const REFUSED = "Forbidden"
const SERVER_FUNCTION_HEADER = { "x-tsr-serverFn": "true" }

const expectSecurityHeaders = ({ label, response }: { readonly label: string; readonly response: APIResponse }): void => {
  const headers = response.headers()
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (name === SECURITY_HEADER.CONTENT_SECURITY_POLICY) {
      expect(headers[name.toLowerCase()], `${label}: ${name}`).toBeTruthy()
    } else {
      expect(headers[name.toLowerCase()], `${label}: ${name}`).toBe(value)
    }
  }
}

const responsesOf = async (request: APIRequestContext) => {
  const [script] = (await readdir(CLIENT_ASSETS)).filter((file) => file.endsWith(".js"))
  return [
    { label: "a prerendered page", response: await request.get("/"), status: HTTP_STATUS.OK },
    { label: "a page rendered on request", response: await request.get(ROUTES.COURSES), status: HTTP_STATUS.OK },
    { label: "a missing page", response: await request.get("/this-page-does-not-exist"), status: HTTP_STATUS.NOT_FOUND },
    { label: "an auth API answer", response: await request.get(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.GET_SESSION}`), status: HTTP_STATUS.OK },
    { label: "a refused server function", response: await request.post("/_serverFn/refused"), status: HTTP_STATUS.FORBIDDEN },
    { label: "a static file", response: await request.get(ROUTES.ROBOTS_TXT), status: HTTP_STATUS.OK },
    { label: "a hashed script", response: await request.get(`${BUILD_FILES_PATH_PREFIX}${script ?? ""}`), status: HTTP_STATUS.OK },
    {
      label: "a hashed script the build did not write",
      response: await request.get(`${BUILD_FILES_PATH_PREFIX}missing-${script ?? ""}`),
      status: HTTP_STATUS.NOT_FOUND,
    },
  ]
}

test("every response carries X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Cross-Origin-Opener-Policy and Permissions-Policy", async ({
  request,
}) => {
  for (const { label, response, status } of await responsesOf(request)) {
    expect(response.status(), label).toBe(status)
    expectSecurityHeaders({ response, label })
  }
})

test("every response over HTTPS carries Strict-Transport-Security", async ({ baseURL, playwright }) => {
  const proxy = await startHttpsProxy(zod.string().parse(baseURL))
  const overHttps = await playwright.request.newContext({ baseURL: proxy.origin, ignoreHTTPSErrors: true })

  try {
    for (const { label, response, status } of await responsesOf(overHttps)) {
      expect(new URL(response.url()).protocol, label).toBe("https:")
      expect(response.status(), label).toBe(status)
      expect(response.headers()[SECURITY_HEADER.STRICT_TRANSPORT_SECURITY.toLowerCase()], label).toBe(
        HTTPS_SECURITY_HEADERS[SECURITY_HEADER.STRICT_TRANSPORT_SECURITY],
      )
      expectSecurityHeaders({ response, label })
    }
  } finally {
    await overHttps.dispose()
    await proxy.close()
  }
})

test("a server function answers a request from this site and refuses one from another site, a sibling subdomain included", async ({
  baseURL,
  request,
}) => {
  const origin = String(baseURL)
  const { id, method } = await builtServerFunction(SESSION_FUNCTION)
  const call = async (headers: Record<string, string>) => {
    const response = await request.fetch(`${SERVER_FUNCTION_PATH}${id}`, { headers: { [IP_ADDRESS_HEADER]: ownAddress(), ...SERVER_FUNCTION_HEADER, ...headers }, method })
    return { body: await response.text(), status: response.status() }
  }

  for (const headers of [{ Origin: origin, "Sec-Fetch-Site": "same-origin" }, { Origin: origin }]) {
    expect(await call(headers), JSON.stringify(headers)).toMatchObject({ status: HTTP_STATUS.OK })
  }
  for (const headers of [{ Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" }, { "Sec-Fetch-Site": "same-site" }, { Origin: "https://evil.example" }, {}]) {
    expect(await call(headers), JSON.stringify(headers)).toStrictEqual({ body: REFUSED, status: HTTP_STATUS.FORBIDDEN })
  }
})
