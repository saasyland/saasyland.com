import { getCookies, getSessionCookie } from "better-auth/cookies"
import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH_COOKIES, LAST_LOGIN_METHOD_COOKIE, LOGIN_METHOD } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER } from "~/src/modules/_core/constants/api"
import { SESSION_ATTRIBUTE, SESSION_COOKIE_NAMES } from "~/src/modules/session/session.constants"
import { carriesSessionCookie, markSession } from "~/src/modules/session/session.rewrite"

import { APP_SLUG } from "~/src/presentation/branding"

const rewriteHandlers = vi.fn<(selector: string, handlers: HTMLRewriterElementContentHandlers) => void>()
const transformPage = vi.fn<(page: Response) => Response>()

class TestHTMLRewriter implements HTMLRewriter {
  on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers(selector, handlers)

    return this
  }

  onDocument(): this {
    return this
  }

  transform(page: Response): Response {
    return transformPage(page)
  }
}

const requestWith = (cookie: string): Request => new Request("https://localhost/", { headers: { Cookie: cookie } })

const [plainName, hostName] = SESSION_COOKIE_NAMES

const COOKIE_HEADERS = [
  "",
  `${LAST_LOGIN_METHOD_COOKIE}=${LOGIN_METHOD.EMAIL}`,
  `${plainName}=token.signature`,
  `${hostName}=token.signature`,
  `theme=dark; ${hostName}=token%2Bsigned; ${LAST_LOGIN_METHOD_COOKIE}=${LOGIN_METHOD.GITHUB}`,
  `${plainName}=`,
  `${APP_SLUG}.session_data=cached`,
  "better-auth.session_token=token.signature",
]

describe("the session cookie", () => {
  it.each(Object.values(AUTH_COOKIES))(
    "is named as Better Auth names it from the site's own configuration, with the prefix $cookiePrefix",
    (cookies) => {
      const { sessionToken } = getCookies({ ...auth.options, advanced: { ...auth.options.advanced, ...cookies } })

      expect(SESSION_COOKIE_NAMES).toContain(sessionToken.name)
    },
  )

  it.each(COOKIE_HEADERS)(
    "is found exactly when Better Auth's own check finds it under a prefix the site uses, in the Cookie header %j",
    (cookie) => {
      const request = requestWith(cookie)

      expect(carriesSessionCookie(request)).toBe(
        Object.values(AUTH_COOKIES).some(({ cookiePrefix }) => getSessionCookie(request, { cookiePrefix }) !== null),
      )
    },
  )

  it("is not found under the __Secure- name, which Better Auth's own check accepts but the site never sets", () => {
    expect(carriesSessionCookie(requestWith(`__Secure-${plainName}=token.signature`))).toBe(false)
  })

  it("is not found in a request without a Cookie header, nor does Better Auth's own check find it", () => {
    const request = new Request("https://localhost/")

    expect(carriesSessionCookie(request)).toBe(false)
    expect(getSessionCookie(request, { cookiePrefix: AUTH_COOKIES.DEPLOYED.cookiePrefix })).toBeNull()
  })
})

describe("the session mark on a page", () => {
  beforeEach(() => {
    rewriteHandlers.mockReset()
    transformPage.mockReset()
    transformPage.mockImplementation(() => new Response("marked page"))
    vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("leaves the page of a request without a session cookie untouched", () => {
    const page = new Response("<html>Page</html>")

    expect(markSession({ locale: "en-US", page, request: requestWith(`${LAST_LOGIN_METHOD_COOKIE}=${LOGIN_METHOD.EMAIL}`) })).toBe(page)
    expect(rewriteHandlers).not.toHaveBeenCalled()
  })

  it("marks the document of a request that carries the session cookie, without asking anyone whether the session is valid", async () => {
    const page = new Response("<html>Page</html>")
    const setAttribute = vi.fn<(name: string, value: string) => void>()

    const marked = markSession({ locale: "en-US", page, request: requestWith(`${hostName}=token.signature`) })

    const handlers = new Map(rewriteHandlers.mock.calls).get("html")
    if (!handlers?.element) {
      throw new Error("The session mark registered no html element handler")
    }

    await Reflect.apply(handlers.element.bind(handlers), handlers, [{ setAttribute }])

    expect(await marked.text()).toBe("marked page")
    expect(transformPage).toHaveBeenCalledExactlyOnceWith(page)
    expect(rewriteHandlers).toHaveBeenCalledOnce()
    expect(setAttribute).toHaveBeenCalledExactlyOnceWith(SESSION_ATTRIBUTE, "")
  })

  it("tells the browser not to store the document of a request that carries the session cookie", () => {
    const page = new Response("<html>Page</html>", { headers: { [CACHE_CONTROL_HEADER]: CACHE_CONTROL.REVALIDATE } })
    transformPage.mockImplementation((original) => new Response("marked page", original))

    const marked = markSession({ locale: "en-US", page, request: requestWith(`${plainName}=token.signature`) })

    expect(marked.headers.get(CACHE_CONTROL_HEADER)).toBe(CACHE_CONTROL.PRIVATE)
  })

  it("is the attribute the stylesheet's signed-in variant matches", () => {
    expect(readFileSync("src/presentation/styles/globals.css", "utf8")).toContain(
      `@custom-variant signed-in (&:where([${SESSION_ATTRIBUTE}] *));`,
    )
  })
})
