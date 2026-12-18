import type { Browser, Locator, Page } from "@playwright/test"

import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { accessibilityViolations, COLOR_SCHEMES } from "~/e2e/fixtures/accessibility"
import { ownAddress } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { filterByOption, gridMessages, gridOf, hideColumn, removeFilter, resetLayout } from "~/e2e/fixtures/data-grid"
import { expectInvitationEmail } from "~/e2e/fixtures/invitation-emails"
import { approveGitHub } from "~/e2e/fixtures/github"
import type { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage, recordRenderedLocations, RENDERED_LOCATION_KEY } from "~/e2e/pages/base-page"
import sonnerMessages from "~/messages/en-US/components.shadcn.sonner.json" with { type: "json" }
import invitationsMessages from "~/messages/en-US/pages.admin.users.invitations.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"

const [admin] = TEST_ACCOUNTS

const INVITATIONS_PAGE = "/admin/users/invitations"

const TWO_FACTOR_SETUP = /\/auth\/two-factor-setup(?:\?.*)?$/u
const INVITEE_NAME = "Invited Admin"
const GITHUB_ID_RANGE = 1e9
const GITHUB_RETURN = "/auth/callback?redirect="

const inviteeEmail = (): string => `invited.${crypto.randomUUID()}@example.test`

const openInvitations = async ({ appPage, authPage, page }: { appPage: BasePage; authPage: AuthPage; page: Page }): Promise<void> => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(INVITATIONS_PAGE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const invite = async ({ email, page, role }: { readonly email: string; readonly page: Page; readonly role: "Admin" | "Customer" }): Promise<void> => {
  await page.getByRole("button", { exact: true, name: "Invite user" }).click()
  const dialog = page.getByRole("dialog", { name: "Invite a user" })
  await dialog.getByRole("textbox", { name: "Email" }).fill(email)
  await dialog.getByRole("button", { name: /Role/u }).click()
  await page.getByRole("option", { exact: true, name: role }).click()
  await dialog.getByRole("button", { exact: true, name: "Send invitation" }).click()
  await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible()
}

const rowOf = ({ email, page }: { readonly email: string; readonly page: Page }) => page.getByRole("row").filter({ hasText: email })

const toast = ({ page, text }: { readonly page: Page; readonly text: string }): Locator => page.getByRole("region", { name: sonnerMessages.label }).getByRole("listitem").filter({ hasText: text })

const settle = async (page: Page): Promise<void> => {
  const base = new BasePage(page)
  await base.waitForAppReady()
  await base.waitForHydration(page.getByRole("main"))
}

const continueWithGitHub = async (page: Page): Promise<void> => {
  const returned = page.waitForResponse((response) => response.url().includes(GITHUB_RETURN))
  await page.getByRole("button", { name: /continue with github/iu }).click()
  await returned
  await page.waitForURL(/\/auth\/invite\?token=/u, { waitUntil: "domcontentloaded" })
  await settle(page)
}

const githubId = (): number => Math.floor(Math.random() * GITHUB_ID_RANGE) + 1

const openLink = async ({ baseURL, browser, github, link }: { readonly baseURL: string | undefined; readonly browser: Browser; readonly github?: string; readonly link: URL }): Promise<Page> => {
  const context = await browser.newContext({ ...(baseURL === undefined ? {} : { baseURL }), extraHTTPHeaders: { [IP_ADDRESS_HEADER]: ownAddress() } })
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  const page = await context.newPage()
  if (github !== undefined) {
    await approveGitHub({ page, identity: { email: github, id: githubId(), name: INVITEE_NAME } })
  }
  await page.goto(`${link.pathname}${link.search}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await settle(page)
  return page
}

test("an admin invites a person as an admin, who chooses a name and password and is asked to turn on two-factor authentication before the admin console", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, authPage, page })
  const email = inviteeEmail()
  await invite({ page, email, role: "Admin" })
  const sent = toast({ page, text: invitationsMessages.feedback.sent.replace("{email}", email) })
  await sent.hover()
  await expect(rowOf({ page, email })).toContainText("Pending")
  await expect(rowOf({ page, email })).toContainText("Admin")
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme })
    expect(await accessibilityViolations(page)).toEqual([])
  }
  await expect(sent).toBeVisible()

  const invitee = await openLink({ browser, baseURL, link: await expectInvitationEmail({ request, recipient: email }) })
  await expect(invitee.getByRole("heading", { level: 1, name: "Join SaaSy Land" })).toBeVisible()
  await expect(invitee.getByLabel("Email", { exact: true })).toHaveValue(email)
  expect(await accessibilityViolations(invitee)).toEqual([])
  await invitee.getByLabel("Name", { exact: true }).fill(INVITEE_NAME)
  await invitee.locator("#invite-password").fill(TEST_PASSWORD)
  await invitee.getByRole("button", { exact: true, name: "Create account" }).click()
  await expect(invitee).toHaveURL(TWO_FACTOR_SETUP)
  await expect(invitee.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()

  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(rowOf({ page, email })).toHaveCount(0)
  await invitee.context().close()
})

test("resending an invitation sends a new link, and the earlier one stops working", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, authPage, page })
  const email = inviteeEmail()
  await invite({ page, email, role: "Customer" })
  const first = await expectInvitationEmail({ request, recipient: email })

  await rowOf({ page, email }).getByRole("button", { name: `Actions for the invitation to ${email}` }).click()
  await page.getByRole("menuitem", { name: `Resend the invitation to ${email}` }).click()
  await expect(page.getByText(`A new link was sent to ${email}.`)).toBeVisible()
  const second = await expectInvitationEmail({ request, recipient: email, expectedCount: 2 })
  expect(second.toString()).not.toBe(first.toString())

  const stale = await openLink({ browser, baseURL, link: first })
  await expect(stale.getByRole("heading", { level: 1, name: "This invitation link doesn't work" })).toBeVisible()
  await stale.context().close()
  const fresh = await openLink({ browser, baseURL, link: second })
  await expect(fresh.getByRole("heading", { level: 1, name: "Join SaaSy Land" })).toBeVisible()
  await fresh.context().close()
})

test("revoking an invitation takes it off the list and its link says it was withdrawn", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, authPage, page })
  const email = inviteeEmail()
  await invite({ page, email, role: "Customer" })
  const link = await expectInvitationEmail({ request, recipient: email })

  await rowOf({ page, email }).getByRole("button", { name: `Actions for the invitation to ${email}` }).click()
  await page.getByRole("menuitem", { name: `Revoke the invitation to ${email}` }).click()
  await page
    .getByRole("alertdialog", { name: invitationsMessages.revokeDialog.title })
    .getByRole("button", { exact: true, name: "Revoke invitation" })
    .click()
  await expect(page.getByText(`The invitation to ${email} was revoked.`)).toBeVisible()
  await expect(rowOf({ page, email })).toHaveCount(0)

  const invitee = await openLink({ browser, baseURL, link })
  await expect(invitee.getByRole("heading", { level: 1, name: "This invitation was withdrawn" })).toBeVisible()
  await invitee.context().close()
})

test("an expired invitation is marked on the list and its link asks for a new one", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, authPage, page })
  const email = inviteeEmail()
  await invite({ page, email, role: "Customer" })
  const link = await expectInvitationEmail({ request, recipient: email })

  const expired = await request.get("/__test/invitations/expire", { params: { email } })
  expect(await expired.json()).toEqual({ expired: 1 })
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(rowOf({ page, email })).toContainText("Link expired")

  const invitee = await openLink({ browser, baseURL, link })
  await expect(invitee.getByRole("heading", { level: 1, name: "This invitation has expired" })).toBeVisible()
  await invitee.context().close()
})

test("an invitee who continues with GitHub under the invited address comes back signed in and accepts the role", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, authPage, page })
  const email = inviteeEmail()
  await invite({ page, email, role: "Admin" })

  const invitee = await openLink({ browser, baseURL, link: await expectInvitationEmail({ request, recipient: email }), github: email })
  await continueWithGitHub(invitee)
  await expect(invitee.getByRole("heading", { level: 1, name: "Accept your invitation" })).toBeVisible()
  await expect(invitee.getByText(`You're signed in as ${email}.`, { exact: false })).toBeVisible()
  await invitee.getByRole("button", { exact: true, name: "Accept invitation" }).click()
  await expect(invitee).toHaveURL(TWO_FACTOR_SETUP)
  await expect(invitee.getByRole("note")).toHaveText(twoFactorSetupMessages.needsPassword)

  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(rowOf({ page, email })).toHaveCount(0)
  await invitee.context().close()
})

test("an invitee signed in with another address is told so, signs out and can then accept with the invited one", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, authPage, page })
  const email = inviteeEmail()
  const other = inviteeEmail()
  await invite({ page, email, role: "Customer" })

  const invitee = await openLink({ browser, baseURL, link: await expectInvitationEmail({ request, recipient: email }), github: other })
  await continueWithGitHub(invitee)
  await expect(invitee.getByRole("heading", { level: 1, name: "This invitation is for another address" })).toBeVisible()
  await expect(invitee.getByText(other, { exact: false })).toBeVisible()
  await invitee.getByRole("button", { exact: true, name: "Sign out" }).click()
  await expect(invitee.getByRole("heading", { level: 1, name: "Join SaaSy Land" })).toBeVisible()
  await expect(invitee.getByLabel("Email", { exact: true })).toHaveValue(email)
  await invitee.context().close()
})

test("the admin searches the open invitations, filters them by role, hides a column and keeps the layout after a reload", async ({
  appPage,
  authPage,
  page,
}) => {
  await openInvitations({ appPage, authPage, page })
  const asAdmin = inviteeEmail()
  const asCustomer = inviteeEmail()
  await invite({ page, email: asAdmin, role: "Admin" })
  await invite({ page, email: asCustomer, role: "Customer" })
  const { table } = invitationsMessages
  const grid = gridOf({ page, label: invitationsMessages.title })
  const rows = grid.locator("tbody tr")

  await grid.getByRole("searchbox", { name: invitationsMessages.search }).fill(asCustomer)
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(asCustomer)
  await grid.getByRole("searchbox", { name: invitationsMessages.search }).fill("")
  await filterByOption({ grid, column: table.role, option: usersMessages.filters.role.options.admin })
  await expect(rows.filter({ hasText: asAdmin })).toHaveCount(1)
  await expect(rows.filter({ hasText: asCustomer })).toHaveCount(0)
  await removeFilter({ grid, column: table.role })

  const headerNames = grid.getByRole("columnheader")
  await hideColumn({ grid, column: table.invitedBy })
  const arranged = ["", table.email, table.role, table.status, table.sentAt, table.expiresAt, gridMessages.actions.header]
  await expect(headerNames).toHaveText(arranged)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(headerNames).toHaveText(arranged)
  await resetLayout(grid)
  await expect(headerNames).toHaveText([
    "",
    table.email,
    table.role,
    table.status,
    table.invitedBy,
    table.sentAt,
    table.expiresAt,
    gridMessages.actions.header,
  ])
})
