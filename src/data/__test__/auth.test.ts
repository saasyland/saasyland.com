import { expect, expectTypeOf, it } from "vite-plus/test"

import { OAUTH_CLIENTS, OAUTH_CLIENT_ID_VARIABLE, OAUTH_PROVIDERS } from "~/src/data/auth"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

it("names a client ID variable for every OAuth provider, and only variables the Worker's environment declares", () => {
  expectTypeOf<(typeof OAUTH_CLIENT_ID_VARIABLE)[keyof typeof OAUTH_CLIENT_ID_VARIABLE]>().toExtend<keyof Cloudflare.Env>()

  expect(Object.keys(OAUTH_CLIENT_ID_VARIABLE).toSorted(codeUnitOrder)).toStrictEqual(
    OAUTH_PROVIDERS.map(({ id }) => id).toSorted(codeUnitOrder),
  )
})

it("names a client secret variable the Worker's environment declares for every OAuth provider", () => {
  expectTypeOf<(typeof OAUTH_CLIENTS)[keyof typeof OAUTH_CLIENTS]["clientSecretVariable"]>().toExtend<keyof Cloudflare.Env>()

  expect(OAUTH_PROVIDERS.map(({ id }) => OAUTH_CLIENTS[id].clientSecretVariable)).toStrictEqual([
    "AUTH_GITHUB_CLIENT_SECRET",
    "AUTH_GOOGLE_CLIENT_SECRET",
  ])
})
