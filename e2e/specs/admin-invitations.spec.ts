import type { Browser, Locator, Page } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { TEST_PASSWORD } from "~/e2e/data/accounts"
import { TABLE_ROW_SEARCH } from "~/e2e/data/table-rows"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { expectViewInAddress, filterByOption, gridMessages, gridOf, hideColumn, removeFilter, resetLayout } from "~/e2e/fixtures/data-grid"
import { approveGitHub, githubId } from "~/e2e/fixtures/github"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expectInvitationEmail } from "~/e2e/fixtures/invitation-emails"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage, ROUTER_RECORD, recordRouter } from "~/e2e/pages/base-page"
import sonnerMessages from "~/messages/en-US/components.shadcn.sonner.json" with { type: "json" }
import invitationsMessages from "~/messages/en-US/pages.admin.users.invitations.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const TWO_FACTOR_SETUP = /\/auth\/two-factor-setup(?:\?.*)?$/u
const INVITEE_NAME = "Invited Admin"
const GITHUB_RETURN = "/auth/callback?redirect="

const inviteeEmail = (): string => `invited.${crypto.randomUUID()}@example.test`

const openInvitations = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.INVITATIONS)
}

const invite = async ({
  email,
  page,
  role,
}: {
  readonly email: User["select"]["email"]
  readonly page: Page
  readonly role: "Admin" | "Customer"
}): Promise<void> => {
  await page.getByRole("button", { exact: true, name: "Invite user" }).click()
  const dialog = page.getByRole("dialog", { name: "Invite a user" })
  await dialog.getByRole("textbox", { name: "Email" }).fill(email)
  await dialog.getByRole("button", { name: /Role/u }).click()
  await page.getByRole("option", { exact: true, name: role }).click()
  await dialog.getByRole("button", { exact: true, name: "Send invitation" }).click()
  await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible()
}

const rowOf = ({ email, page }: { readonly email: User["select"]["email"]; readonly page: Page }) =>
  page.getByRole("row").filter({ hasText: email })

const toast = ({ page, text }: { readonly page: Page; readonly text: string }): Locator =>
  page.getByRole("region", { name: sonnerMessages.label }).getByRole("listitem").filter({ hasText: text })

const settle = async (page: Page): Promise<void> => {
  const base = new BasePage(page)
  await base.waitForAppReady()
  await waitForHydration(page.getByRole("main"))
}

const continueWithGitHub = async (page: Page): Promise<void> => {
  const returned = page.waitForResponse((response) => response.url().includes(GITHUB_RETURN))
  await page.getByRole("button", { name: /continue with github/iu }).click()
  await returned
  await page.waitForURL(/\/auth\/invite\?token=/u, { waitUntil: "domcontentloaded" })
  await settle(page)
}

const openLink = async ({
  browser,
  github,
  link,
}: {
  readonly browser: Browser
  readonly github?: string
  readonly link: URL
}): Promise<Page> => {
  const context = await browser.newContext({ extraHTTPHeaders: clientHeaders() })
  await context.addInitScript(recordRouter, ROUTER_RECORD)
  const page = await context.newPage()
  if (github) {
    await approveGitHub({ identity: { email: github, id: githubId(), name: INVITEE_NAME }, page })
  }

  await page.goto(`${link.pathname}${link.search}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await settle(page)

  return page
}

test("an admin invites a person as an admin, who chooses a name and password and is asked to turn on two-factor authentication before the admin console", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, page })
  const email = inviteeEmail()
  await invite({ email, page, role: "Admin" })

  await test.step("the list shows the pending invitation, and its notification stays while the admin rests on it", async () => {
    const sent = toast({ page, text: invitationsMessages.feedback.sent.replace("{email}", email) })
    await sent.hover()
    await expect(rowOf({ email, page })).toContainText("Pending")
    await expect(rowOf({ email, page })).toContainText("Admin")
    for (const colorScheme of COLOR_SCHEMES) {
      await page.emulateMedia({ colorScheme })
      expect(await accessibilityViolations(page)).toEqual([])
    }

    await expect(sent).toBeVisible()
  })

  const invitee = await openLink({ browser, link: await expectInvitationEmail({ recipient: email, request }) })

  await test.step("the invitee joins with a name and a password, and is asked for two-factor authentication", async () => {
    await expect(invitee.getByRole("heading", { level: 1, name: "Join SaaSy Land" })).toBeVisible()
    await expect(invitee.getByLabel("Email", { exact: true })).toHaveValue(email)
    expect(await accessibilityViolations(invitee)).toEqual([])
    await invitee.getByLabel("Name", { exact: true }).fill(INVITEE_NAME)
    await invitee.locator("#invite-password").fill(TEST_PASSWORD)
    await invitee.getByRole("button", { exact: true, name: "Create account" }).click()
    await expect(invitee).toHaveURL(TWO_FACTOR_SETUP)
    await expect(invitee.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
  })

  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(rowOf({ email, page })).toHaveCount(0)
  await invitee.context().close()
})

test("resending an invitation sends a new link, and the earlier one stops working", async ({ appPage, browser, page, request }) => {
  await openInvitations({ appPage, page })
  const email = inviteeEmail()
  await invite({ email, page, role: "Customer" })
  const first = await expectInvitationEmail({ recipient: email, request })

  await rowOf({ email, page })
    .getByRole("button", { name: `Actions for the invitation to ${email}` })
    .click()
  await page.getByRole("menuitem", { name: `Resend the invitation to ${email}` }).click()
  await expect(page.getByText(`A new link was sent to ${email}.`)).toBeVisible()
  const second = await expectInvitationEmail({ expectedCount: 2, recipient: email, request })
  expect(second.toString()).not.toBe(first.toString())

  const stale = await openLink({ browser, link: first })
  await expect(stale.getByRole("heading", { level: 1, name: "This invitation link doesn't work" })).toBeVisible()
  await stale.context().close()
  const fresh = await openLink({ browser, link: second })
  await expect(fresh.getByRole("heading", { level: 1, name: "Join SaaSy Land" })).toBeVisible()
  await fresh.context().close()
})

test("revoking an invitation takes it off the list and its link says it was withdrawn", async ({ appPage, browser, page, request }) => {
  await openInvitations({ appPage, page })
  const email = inviteeEmail()
  await invite({ email, page, role: "Customer" })
  const link = await expectInvitationEmail({ recipient: email, request })

  await rowOf({ email, page })
    .getByRole("button", { name: `Actions for the invitation to ${email}` })
    .click()
  await page.getByRole("menuitem", { name: `Revoke the invitation to ${email}` }).click()
  await page
    .getByRole("alertdialog", { name: invitationsMessages.revokeDialog.title })
    .getByRole("button", { exact: true, name: "Revoke invitation" })
    .click()
  await expect(page.getByText(`The invitation to ${email} was revoked.`)).toBeVisible()
  await expect(rowOf({ email, page })).toHaveCount(0)

  const invitee = await openLink({ browser, link })
  await expect(invitee.getByRole("heading", { level: 1, name: "This invitation was withdrawn" })).toBeVisible()
  await invitee.context().close()
})

test("an expired invitation is marked on the list and its link asks for a new one", async ({ appPage, browser, page, request }) => {
  await openInvitations({ appPage, page })
  const email = inviteeEmail()
  await invite({ email, page, role: "Customer" })
  const link = await expectInvitationEmail({ recipient: email, request })

  const expired = await request.get("/__test/invitations/expire", { params: { email } })
  expect(await expired.json()).toEqual({ expired: 1 })
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(rowOf({ email, page })).toContainText("Link expired")

  const invitee = await openLink({ browser, link })
  await expect(invitee.getByRole("heading", { level: 1, name: "This invitation has expired" })).toBeVisible()
  await invitee.context().close()
})

test("an invitee who continues with GitHub under the invited address comes back signed in and accepts the role", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, page })
  const email = inviteeEmail()
  await invite({ email, page, role: "Admin" })

  const invitee = await openLink({ browser, github: email, link: await expectInvitationEmail({ recipient: email, request }) })
  await continueWithGitHub(invitee)
  await expect(invitee.getByRole("heading", { level: 1, name: "Accept your invitation" })).toBeVisible()
  await expect(invitee.getByText(`You're signed in as ${email}.`, { exact: false })).toBeVisible()
  await invitee.getByRole("button", { exact: true, name: "Accept invitation" }).click()
  await expect(invitee).toHaveURL(TWO_FACTOR_SETUP)
  await expect(invitee.getByRole("note")).toHaveText(twoFactorSetupMessages.needsPassword)

  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(rowOf({ email, page })).toHaveCount(0)
  await invitee.context().close()
})

test("an invitee signed in with another address is told so, signs out and can then accept with the invited one", async ({
  appPage,
  browser,
  page,
  request,
}) => {
  await openInvitations({ appPage, page })
  const email = inviteeEmail()
  const other = inviteeEmail()
  await invite({ email, page, role: "Customer" })

  const invitee = await openLink({ browser, github: other, link: await expectInvitationEmail({ recipient: email, request }) })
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
  page,
}) => {
  await openInvitations({ appPage, page })
  const asAdmin = inviteeEmail()
  const asCustomer = inviteeEmail()
  await invite({ email: asAdmin, page, role: "Admin" })
  await invite({ email: asCustomer, page, role: "Customer" })
  const { table } = invitationsMessages
  const grid = gridOf({ label: invitationsMessages.title, page })
  const rows = grid.locator("tbody tr")

  await test.step("search the invitations by address and filter them by role", async () => {
    await grid.getByRole("searchbox", { name: invitationsMessages.search }).fill(asCustomer)
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(asCustomer)
    await grid.getByRole("searchbox", { name: invitationsMessages.search }).fill("")
    await filterByOption({ column: table.role, grid, option: usersMessages.filters.role.options.admin })
    await expect(rows.filter({ hasText: asAdmin })).toHaveCount(1)
    await expect(rows.filter({ hasText: asCustomer })).toHaveCount(0)
    await removeFilter({ column: table.role, grid })
  })

  await test.step("hide a column, which stays hidden after a reload, and reset the layout", async () => {
    const headerNames = grid.getByRole("columnheader")
    await hideColumn({ column: table.invitedBy, grid })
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
})

test("the invitations table keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  const { table } = invitationsMessages
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByOption({ column: table.role, grid, option: usersMessages.filters.role.options.editor }),
    label: invitationsMessages.title,
    page,
    path: ROUTES.ADMIN.USERS.INVITATIONS,
    search: TABLE_ROW_SEARCH,
    sortedColumn: table.email,
  })
})
