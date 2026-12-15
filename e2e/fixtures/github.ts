import type { Page } from "@playwright/test"

import { GITHUB_AUTHORIZE_TEST_PATH } from "~/e2e/data/auth.worker"
import { type GitHubIdentity, githubTestCode } from "~/e2e/data/github"
import { serveAuthorization } from "~/e2e/fixtures/oauth"
import { expect } from "~/e2e/fixtures/test"
import type { AuthPage } from "~/e2e/pages"

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize**"
const GITHUB_ID_RANGE = 1e9

export const approveGitHub = async (page: Page, identity: GitHubIdentity): Promise<void> => {
  await serveAuthorization(page, {
    approve: (authorize) => {
      const approval = new URL(GITHUB_AUTHORIZE_TEST_PATH, authorize.searchParams.get("redirect_uri") ?? "")
      approval.search = authorize.search
      approval.searchParams.set("code", githubTestCode(identity))
      return approval
    },
    authorizeUrl: AUTHORIZE_URL,
    provider: "GitHub",
  })
}

export const signInWithUnconfirmedGitHub = async ({ authPage, page }: { authPage: AuthPage; page: Page }, email: string): Promise<void> => {
  await approveGitHub(page, { email, id: Math.floor(Math.random() * GITHUB_ID_RANGE) + 1, name: "Test User", verified: false })
  await authPage.gotoSignIn()
  await authPage.oauthGitHubButton().click()
  await expect(page).toHaveURL(/\/app\/?$/u)
  await authPage.waitForAppReady()
}
