import { readdir } from "node:fs/promises"

import type { APIRequestContext, APIResponse } from "@playwright/test"
import * as zod from "zod"

import { CLIENT_DIR } from "../../scripts/build-output"

import { BUILD_FILES_DIRECTORY, BUILD_FILES_PATH_PREFIX } from "../../src/data/static-files"
import { HTTPS_SECURITY_HEADERS, HTTP_STATUS, SECURITY_HEADERS } from "../../src/modules/_core/constants/api"
import { ROUTES } from "../../src/routes"
import { startHttpsProxy } from "../fixtures/https-proxy"
import { expect, test } from "../fixtures/test"

const CLIENT_ASSETS = `${CLIENT_DIR}/${BUILD_FILES_DIRECTORY}`
const CONTENT_SECURITY_POLICY = "Content-Security-Policy"
const STRICT_TRANSPORT_SECURITY = "Strict-Transport-Security"

const expectSecurityHeaders = (response: APIResponse, label: string): void => {
  const headers = response.headers()
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (name === CONTENT_SECURITY_POLICY) {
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
    { label: "a static file", response: await request.get("/robots.txt"), status: HTTP_STATUS.OK },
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
    expectSecurityHeaders(response, label)
  }
})

test("every response over HTTPS carries Strict-Transport-Security", async ({ baseURL, playwright }) => {
  const proxy = await startHttpsProxy(zod.string().parse(baseURL))
  const overHttps = await playwright.request.newContext({ baseURL: proxy.origin, ignoreHTTPSErrors: true })

  try {
    for (const { label, response, status } of await responsesOf(overHttps)) {
      expect(new URL(response.url()).protocol, label).toBe("https:")
      expect(response.status(), label).toBe(status)
      expect(response.headers()[STRICT_TRANSPORT_SECURITY.toLowerCase()], label).toBe(HTTPS_SECURITY_HEADERS[STRICT_TRANSPORT_SECURITY])
      expectSecurityHeaders(response, label)
    }
  } finally {
    await overHttps.dispose()
    await proxy.close()
  }
})
