import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { gitHubAppForm, readGitHubAppCredentials } from "~/src/integrations/better-auth/auth.oauth.github"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

const APP = {
  callbackUrl: "https://preview.saasyland.com/api/auth/callback/github",
  name: `Ampersand & "Quotes" <b>'s</b>`,
  organization: "",
  returnUrl: "http://127.0.0.1:50123",
  siteUrl: "https://preview.saasyland.com",
  state: "082062e0-bcee-4657-8bc9-8d5b2d58fd2f",
}

const CREDENTIALS = { client_id: "Iv23liAbCdEfGhIjKlMn", client_secret: "0123456789abcdef0123456789abcdef01234567" }

const formSchema = zod.instanceof(HTMLFormElement)

const parseForm = (html: string): HTMLFormElement =>
  formSchema.parse(new DOMParser().parseFromString(html, "text/html").querySelector("form"))

afterEach(() => vi.restoreAllMocks())

describe("the form that registers the GitHub App", () => {
  it("posts an app that anyone can sign in with, reads only email addresses and returns to the site", () => {
    const form = parseForm(gitHubAppForm(APP))

    expect(form.method).toBe("post")
    expect(form.action).toBe(`https://github.com/settings/apps/new?state=${APP.state}`)

    const manifest = zod.string().parse(new FormData(form).get("manifest"))

    expect(JSON.parse(manifest)).toStrictEqual({
      callback_urls: [APP.callbackUrl],
      default_permissions: { emails: "read" },
      name: APP.name,
      public: true,
      redirect_url: APP.returnUrl,
      url: APP.siteUrl,
    })
  })

  it("names the app on its button without reading the name as HTML", () => {
    expect(parseForm(gitHubAppForm(APP)).textContent.trim()).toBe(`Register ${APP.name} on GitHub`)
  })

  it("registers the app under an organization when one is named", () => {
    expect(parseForm(gitHubAppForm({ ...APP, organization: "acme/../x" })).action).toBe(
      `https://github.com/organizations/acme%2F..%2Fx/settings/apps/new?state=${APP.state}`,
    )
  })
})

describe("the keys of the registered app", () => {
  it("are read from GitHub once with the code of the registration", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({ ...CREDENTIALS, pem: "key" }))

    await expect(readGitHubAppCredentials("a1/b2")).resolves.toStrictEqual({
      clientId: CREDENTIALS.client_id,
      clientSecret: CREDENTIALS.client_secret,
    })
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      "https://api.github.com/app-manifests/a1%2Fb2/conversions",
      expect.objectContaining({ method: HTTP_METHOD.POST }),
    )
  })

  it("fail with GitHub's status when the code is used or older than an hour", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({}, { status: HTTP_STATUS.NOT_FOUND }))

    await expect(readGitHubAppCredentials("used")).rejects.toThrow(
      `GitHub answered ${String(HTTP_STATUS.NOT_FOUND)} to the request for the keys of the new app.`,
    )
  })
})
