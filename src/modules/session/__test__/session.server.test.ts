import { getCookies, getSessionCookie } from "better-auth/cookies"
import { readFileSync } from "node:fs"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import { SESSION } from "~/src/modules/session/session.constants"
import { capSessionExpiry, carriesSessionCookie, markSession } from "~/src/modules/session/session.server"

import { runElementHandler } from "~/src/lib/testing/lib/run-element-handler"

import { APP_SLUG } from "~/src/presentation/branding"

const rewriteHandlers = vi.fn<(selector: string, handlers: HTMLRewriterElementContentHandlers) => void>()
const transformPage = vi.fn<(page: Response) => Response>()

class TestHTMLRewriter implements HTMLRewriter {
  public readonly transform = transformPage

  public on(selector: string, handlers: HTMLRewriterElementContentHandlers): this {
    rewriteHandlers(selector, handlers)

    return this
  }

  public onDocument(): this {
    return this
  }
}

const requestWith = (cookie: string): Request => new Request("https://localhost/", { headers: { Cookie: cookie } })

const [plainName, hostName] = SESSION.COOKIE_NAMES

const COOKIE_HEADERS = [
  "",
  `${AUTH.LAST_LOGIN_METHOD_COOKIE}=${AUTH.LOGIN_METHOD.EMAIL}`,
  `${plainName}=token.signature`,
  `${hostName}=token.signature`,
  `theme=dark; ${hostName}=token%2Bsigned; ${AUTH.LAST_LOGIN_METHOD_COOKIE}=${AUTH.LOGIN_METHOD.GITHUB}`,
  `${plainName}=`,
  `${APP_SLUG}.session_data=cached`,
  "better-auth.session_token=token.signature",
]

describe("the session cookie", () => {
  it.each(Object.values(AUTH.COOKIES))(
    "is named as Better Auth names it from the site's own configuration, with the prefix $cookiePrefix",
    (cookies) => {
      const { sessionToken } = getCookies({ ...auth.options, advanced: { ...auth.options.advanced, ...cookies } })

      expect(SESSION.COOKIE_NAMES).toContain(sessionToken.name)
    },
  )

  it.each(COOKIE_HEADERS)(
    "is found exactly when Better Auth's own check finds it under a prefix the site uses, in the Cookie header %j",
    (cookie) => {
      const request = requestWith(cookie)

      expect(carriesSessionCookie(request)).toBe(
        Object.values(AUTH.COOKIES).some(({ cookiePrefix }) => Boolean(getSessionCookie(request, { cookiePrefix }))),
      )
    },
  )

  it("is not found under the __Secure- name, which Better Auth's own check accepts but the site never sets", () => {
    expect(carriesSessionCookie(requestWith(`__Secure-${plainName}=token.signature`))).toBe(false)
  })

  it("is not found in a request without a Cookie header, nor does Better Auth's own check find it", () => {
    const request = new Request("https://localhost/")

    expect(carriesSessionCookie(request)).toBe(false)
    expect(getSessionCookie(request, { cookiePrefix: AUTH.COOKIES.DEPLOYED.cookiePrefix })).toBeNull()
  })
})

describe("the session mark on a page", () => {
  beforeEach(() => {
    rewriteHandlers.mockReset()
    transformPage.mockReset()
    transformPage.mockReturnValue(new Response("marked page"))
    vi.stubGlobal("HTMLRewriter", TestHTMLRewriter)
  })

  it("leaves the page of a request without a session cookie untouched", () => {
    const page = new Response("<html>Page</html>")

    expect(
      markSession({
        locale: I18N.SUPPORTED_LOCALE.EN_US,
        page,
        request: requestWith(`${AUTH.LAST_LOGIN_METHOD_COOKIE}=${AUTH.LOGIN_METHOD.EMAIL}`),
      }),
    ).toBe(page)
    expect(rewriteHandlers).not.toHaveBeenCalled()
  })

  it("marks the document of a request that carries the session cookie, without asking anyone whether the session is valid", async () => {
    const page = new Response("<html>Page</html>")
    const setAttribute = vi.fn<(name: string, value: string) => void>()

    const marked = markSession({ locale: I18N.SUPPORTED_LOCALE.EN_US, page, request: requestWith(`${hostName}=token.signature`) })

    await runElementHandler({ element: { setAttribute }, registered: rewriteHandlers.mock.calls, selector: "html" })

    await expect(marked.text()).resolves.toBe("marked page")
    expect(transformPage).toHaveBeenCalledExactlyOnceWith(page)
    expect(rewriteHandlers).toHaveBeenCalledOnce()
    expect(setAttribute).toHaveBeenCalledExactlyOnceWith(SESSION.ATTRIBUTE, "")
  })

  it("tells the browser not to store the document of a request that carries the session cookie", () => {
    const page = new Response("<html>Page</html>", { headers: { [HTTP.HEADER.CACHE_CONTROL]: HTTP.CACHE_CONTROL.REVALIDATE } })
    transformPage.mockImplementation((original) => new Response("marked page", original))

    const marked = markSession({ locale: I18N.SUPPORTED_LOCALE.EN_US, page, request: requestWith(`${plainName}=token.signature`) })

    expect(marked.headers.get(HTTP.HEADER.CACHE_CONTROL)).toBe(HTTP.CACHE_CONTROL.PRIVATE)
  })

  it("is the attribute the stylesheet's signed-in variant matches", () => {
    expect(readFileSync("src/presentation/styles/globals.css", "utf8")).toContain(
      `@custom-variant signed-in (&:where([${SESSION.ATTRIBUTE}] *));`,
    )
  })
})

describe(capSessionExpiry, () => {
  const CREATED_AT = new Date("2026-11-01T00:00:00.000Z")
  const ABSOLUTE_END = new Date(CREATED_AT.getTime() + SESSION.LIFETIME.ABSOLUTE_SECONDS * TIME.MILLISECONDS_PER_SECOND)

  it("keeps a refresh that ends before the session's absolute lifetime", () => {
    const data = { expiresAt: new Date(ABSOLUTE_END.getTime() - TIME.MILLISECONDS_PER_SECOND) }

    expect(capSessionExpiry({ data, session: { createdAt: CREATED_AT } })).toBe(data)
  })

  it("ends a refresh at the session's absolute lifetime", () => {
    const data = { expiresAt: new Date(ABSOLUTE_END.getTime() + TIME.MILLISECONDS_PER_SECOND), updatedAt: CREATED_AT }

    expect(capSessionExpiry({ data, session: { createdAt: CREATED_AT } })).toStrictEqual({ expiresAt: ABSOLUTE_END, updatedAt: CREATED_AT })
  })

  it.each([
    { data: { country: "PL" }, session: { createdAt: CREATED_AT }, when: "an update that sets no expiry" },
    { data: { expiresAt: ABSOLUTE_END }, session: undefined, when: "an update outside a request that holds the session" },
  ])("leaves $when unchanged", ({ data, session }) => {
    expect(capSessionExpiry({ data, session })).toBe(data)
  })
})
