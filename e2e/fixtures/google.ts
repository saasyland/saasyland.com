import type { Page } from "@playwright/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { GOOGLE_AUTHORIZE_PATH, GOOGLE_AUTHORIZE_TEST_PATH, GOOGLE_IDENTITY_PARAM, googleTestIdentityParam } from "~/e2e/data/google"
import type { E2e } from "~/e2e/e2e.types"
import { serveAuthorization } from "~/e2e/fixtures/oauth"

const AUTHORIZE_URL = `${AUTH.OAUTH.CLIENTS[AUTH.PROVIDER.GOOGLE].authorizeOrigin}${GOOGLE_AUTHORIZE_PATH}**`

export const approveGoogle = async ({
  identity,
  page,
}: {
  readonly identity: E2e["googleIdentity"]
  readonly page: Page
}): Promise<void> => {
  await serveAuthorization({
    approve: (authorize) => {
      const approval = new URL(GOOGLE_AUTHORIZE_TEST_PATH, authorize.searchParams.get("redirect_uri") ?? "")
      approval.search = authorize.search
      approval.searchParams.set(GOOGLE_IDENTITY_PARAM, googleTestIdentityParam(identity))

      return approval
    },

    authorizeUrl: AUTHORIZE_URL,
    page,
    provider: "Google",
  })
}
