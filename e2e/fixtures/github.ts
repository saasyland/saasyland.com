import type { Page } from "@playwright/test"
import { randomInt } from "node:crypto"

import { GITHUB_AUTHORIZE_TEST_PATH, githubTestCode } from "~/e2e/data/github"
import type { E2e } from "~/e2e/e2e.types"
import { serveAuthorization } from "~/e2e/fixtures/oauth"
import { expect } from "~/e2e/fixtures/test"
import type { AuthPage } from "~/e2e/pages/auth-page"

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize**"
const GITHUB_ID_RANGE = 1e9

export const githubId = (): number => randomInt(1, GITHUB_ID_RANGE)

export const approveGitHub = async ({
  identity,
  page,
}: {
  readonly identity: E2e["githubIdentity"]
  readonly page: Page
}): Promise<void> => {
  await serveAuthorization({
    approve: (authorize) => {
      const approval = new URL(GITHUB_AUTHORIZE_TEST_PATH, authorize.searchParams.get("redirect_uri") ?? "")
      approval.search = authorize.search
      approval.searchParams.set("code", githubTestCode(identity))

      return approval
    },

    authorizeUrl: AUTHORIZE_URL,
    page,
    provider: "GitHub",
  })
}

export const signInWithUnconfirmedGitHub = async ({
  authPage,
  email,
  page,
}: {
  readonly authPage: AuthPage
  readonly email: string
  readonly page: Page
}): Promise<void> => {
  await approveGitHub({ identity: { email, id: githubId(), name: "Test User", verified: false }, page })
  await authPage.gotoSignIn()
  await authPage.oauthGitHubButton().click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await authPage.waitForAppReady()
}
