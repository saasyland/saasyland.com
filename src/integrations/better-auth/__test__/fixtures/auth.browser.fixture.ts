import { getRequest } from "@tanstack/react-start/server"
import { vi } from "vite-plus/test"

import { auth } from "~/src/integrations/better-auth/auth.server"

import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"

const COOKIE = /^(?<name>[^=]+)=(?<value>[^;]*)/u

const { browserFetch } = vi.hoisted(() => {
  const sendRequest = vi.fn<typeof fetch>()
  vi.stubGlobal("fetch", sendRequest)
  vi.stubEnv("BETTER_AUTH_URL", "http://127.0.0.1:3000")

  return { browserFetch: sendRequest }
})

const keepCookies = ({ headers, response }: { readonly headers: Headers; readonly response: Response }): void => {
  const cookies = new Map<string, string>()
  for (const cookie of [...(headers.get("cookie") ?? "").split("; "), ...response.headers.getSetCookie()]) {
    const { name = "", value = "" } = COOKIE.exec(cookie)?.groups ?? {}
    cookies.set(name, value)
  }

  const kept = [...cookies].filter(([, value]) => Boolean(value)).map(([name, value]) => `${name}=${value}`)
  headers.set("cookie", kept.join("; "))
}

export const openBrowser = (visitor: Headers): { readonly headers: Headers } => {
  const headers = new Headers(visitor)

  browserFetch.mockImplementation(async (input, init) => {
    const request = new Request(input, init)
    for (const [name, value] of headers) {
      request.headers.set(name, value)
    }

    vi.mocked(getRequest).mockReturnValue(request)

    const response = await auth.handler(request)
    await flushWaitUntil()
    keepCookies({ headers, response })

    return response
  })

  return { headers }
}
