import { expect, expectTypeOf, it } from "vite-plus/test"

import { OAUTH_CLIENT_ID_VARIABLE, OAUTH_PROVIDERS } from "~/src/data/auth"

import { codeUnitOrder } from "~/src/lib/sort-order"

it("names a client ID variable for every OAuth provider, and only variables the Worker's environment declares", () => {
  expectTypeOf<(typeof OAUTH_CLIENT_ID_VARIABLE)[keyof typeof OAUTH_CLIENT_ID_VARIABLE]>().toExtend<keyof Cloudflare.Env>()
  expect(Object.keys(OAUTH_CLIENT_ID_VARIABLE).toSorted(codeUnitOrder)).toStrictEqual(
    OAUTH_PROVIDERS.map(({ id }) => id).toSorted(codeUnitOrder),
  )
})
