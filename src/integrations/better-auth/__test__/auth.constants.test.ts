import { describe, expect, expectTypeOf, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

const { CLIENTS } = AUTH.OAUTH

describe("the OAuth providers", () => {
  it("names for every OAuth provider only variables the Worker's environment declares", () => {
    expectTypeOf<(typeof CLIENTS)[keyof typeof CLIENTS]["clientIdVariable" | "clientSecretVariable"]>().toExtend<keyof Cloudflare.Env>()

    expect(AUTH.OAUTH.PROVIDERS.map(({ id }) => CLIENTS[id].clientSecretVariable)).toStrictEqual([
      "AUTH_GITHUB_CLIENT_SECRET",
      "AUTH_GOOGLE_CLIENT_SECRET",
    ])
  })
})
