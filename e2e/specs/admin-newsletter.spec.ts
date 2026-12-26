import type { APIRequestContext, Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import * as zod from "zod"

import { EMAIL_HEADER, ONE_CLICK_UNSUBSCRIBE } from "~/src/integrations/resend/resend.constants"

import {
  NEWSLETTER_EMAIL_PURPOSE,
  NEWSLETTER_STATUS,
  NEWSLETTER_STATUSES,
} from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { TEST_NEWSLETTER_READERS } from "~/e2e/data/newsletter"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import { getSentEmails, latestEmail, linkTo } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import navigationMessages from "~/messages/en-US/navigation.newsletter.json" with { type: "json" }
import adminMessages from "~/messages/en-US/pages.admin.json" with { type: "json" }
import composeMessages from "~/messages/en-US/pages.admin.newsletter.compose.json" with { type: "json" }
import newsletterMessages from "~/messages/en-US/pages.admin.newsletter.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const [reader, formulaReader] = TEST_NEWSLETTER_READERS
const { subscribers, issues } = newsletterMessages
const SEND_ISSUE_FUNCTION = "sendNewsletterIssue"
const NOTHING_TO_ANYONE = issues.recipients.replace("{sent, number}", "0").replace("{recipients, number}", String.raw`\d+`)
const NOTHING_SENT = new RegExp(`^${NOTHING_TO_ANYONE}$`, "u")

const subscriberSchema = zod.object({ status: zod.enum(NEWSLETTER_STATUSES), unsubscribeToken: zod.string() })

const readSubscriber = async ({ email, request }: { readonly email: string; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/newsletter", { params: { email } })
  expect(response.ok()).toBe(true)

  return subscriberSchema.parse(await response.json())
}

const subscribeInPolish = async ({
  appPage,
  page,
  request,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly request: APIRequestContext
}) => {
  const id = crypto.randomUUID()
  const email = `newsletter.issue.${id}@example.test`
  await page.setExtraHTTPHeaders(clientHeaders())
  await appPage.open("/pl-PL")
  const footer = page.getByRole("contentinfo")
  const emailField = footer.getByRole("textbox", { exact: true, name: "Adres e-mail" })
  await emailField.scrollIntoViewIfNeeded()
  await emailField.fill(email)
  await footer.getByRole("button", { exact: true, name: "Zapisz się" }).click()
  const { html } = await latestEmail({
    expectedCount: 1,
    purpose: NEWSLETTER_EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION,
    recipient: email,
    request,
  })
  await appPage.open(linkTo({ html, path: ROUTES.NEWSLETTER.CONFIRM }).href)
  await page.getByRole("button", { exact: true, name: "Potwierdź zapis" }).click()
  await expect
    .poll(async () => {
      const subscriber = await readSubscriber({ email, request })

      return subscriber.status
    })
    .toBe(NEWSLETTER_STATUS.SUBSCRIBED)
  await page.setExtraHTTPHeaders({})

  return email
}

test("the admin finds a subscriber and exports the list to a CSV that keeps a formula-like address as text", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await page.getByRole("link", { exact: true, name: navigationMessages.admin.newsletter }).first().click()
  await expect(page).toHaveURL(ROUTES.ADMIN.NEWSLETTER.INDEX)
  await appPage.waitForAppReady()

  await page.getByRole("searchbox", { name: subscribers.search }).fill("formula.reader")
  const rows = page.getByRole("table", { name: subscribers.title }).locator("tbody tr")
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(formulaReader.email)
  await expect(rows.first()).toContainText(subscribers.status.pending)
  await expect(rows.first()).toContainText(subscribers.notConfirmed)

  const downloading = page.waitForEvent("download")
  await page.getByRole("button", { name: gridMessages.toolbar.export }).click()
  const download = await downloading
  const source = await readFile(await download.path(), "utf8")
  const lines = source.replace(/^﻿/u, "").trim().split("\r\n")

  expect(download.suggestedFilename()).toMatch(/^newsletter-subscribers-\d{4}-\d{2}-\d{2}\.csv$/u)
  const [, exportedReader] = lines

  expect(lines).toHaveLength(2)
  expect(exportedReader).toMatch(new RegExp(`^'${formulaReader.email},${subscribers.status.pending},`, "u"))
})

test("the admin sends an issue in two languages, each confirmed subscriber gets it once in their language and can unsubscribe in one click", async ({
  appPage,
  page,
  request,
}) => {
  const polishReader = await subscribeInPolish({ appPage, page, request })
  const subject = `Build log ${crypto.randomUUID()}`
  const polishSubject = `Dziennik ${subject}`

  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.NEWSLETTER.ISSUES)
  await page.getByRole("link", { name: newsletterMessages.newIssue }).click()
  await expect(page).toHaveURL(ROUTES.ADMIN.NEWSLETTER.COMPOSE)
  await appPage.waitForAppReady()

  await page.getByLabel(composeMessages.form.subject).fill(subject)
  await page.getByLabel(composeMessages.form.body).fill("What shipped this week.\n\nWhat comes next.")
  await page.getByRole("button", { name: new RegExp(adminMessages.components.formLanguages.label, "u") }).click()
  await page.getByRole("option", { name: /pl-PL/u }).click()
  await page.getByLabel(composeMessages.form.subject).fill(polishSubject)
  await page.getByLabel(composeMessages.form.body).fill("Co weszło w tym tygodniu.")
  const preview = page.getByRole("region", { name: composeMessages.preview.title })
  await expect(preview).toContainText(polishSubject)

  await page.getByRole("button", { name: composeMessages.form.send }).click()
  const dialog = page.getByRole("alertdialog", { name: composeMessages.confirm.title })
  await dialog.getByRole("button", { name: composeMessages.confirm.send }).click()
  await expect(page).toHaveURL(ROUTES.ADMIN.NEWSLETTER.ISSUES)
  const row = page.getByRole("row").filter({ hasText: subject })
  await expect(row).toContainText(issues.status.sent)

  const issueFor = async ({ recipient, title }: { readonly recipient: string; readonly title: string }) => {
    const emails = await getSentEmails({ recipient, request })

    return emails.filter((email) => email.subject === title)
  }
  await expect
    .poll(async () => {
      const received = await issueFor({ recipient: reader.email, title: subject })

      return received.length
    })
    .toBe(1)
  await expect
    .poll(async () => {
      const received = await issueFor({ recipient: polishReader, title: polishSubject })

      return received.length
    })
    .toBe(1)
  expect(await issueFor({ recipient: formulaReader.email, title: subject })).toHaveLength(0)

  const [polishIssue] = await issueFor({ recipient: polishReader, title: polishSubject })
  expect(polishIssue?.html).toContain('lang="pl-PL"')
  expect(polishIssue?.html).toContain("Co weszło w tym tygodniu.")
  expect(polishIssue?.headers[EMAIL_HEADER.LIST_UNSUBSCRIBE_POST]).toBe(ONE_CLICK_UNSUBSCRIBE)
  const oneClick = polishIssue?.headers[EMAIL_HEADER.LIST_UNSUBSCRIBE]?.replaceAll(/^<|>$/gu, "") ?? ""
  expect(new URL(oneClick).pathname).toBe("/pl-PL/newsletter/unsubscribe")
  expect(polishIssue?.html).toContain(`href="${oneClick.replaceAll("&", "&amp;")}"`)

  const unsubscribed = await request.post(oneClick, {
    data: ONE_CLICK_UNSUBSCRIBE,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  })
  expect(unsubscribed.ok()).toBe(true)
  await expect
    .poll(async () => {
      const subscriber = await readSubscriber({ email: polishReader, request })

      return subscriber.status
    })
    .toBe(NEWSLETTER_STATUS.UNSUBSCRIBED)
  const subscriber = await readSubscriber({ email: reader.email, request })
  expect(subscriber.status).toBe(NEWSLETTER_STATUS.SUBSCRIBED)

  await appPage.open(ROUTES.ADMIN.USERS.AUDIT_LOG)
  await expect(page.getByRole("row").filter({ hasText: auditLogMessages.actions["send-newsletter"] }).first()).toContainText(
    auditLogMessages.table.targets["newsletter-issue"],
  )
})

test("an issue that stopped while sending is resumed from its row menu under Issues and sends each remaining email once", async ({
  appPage,
  page,
  request,
}) => {
  const subject = `Resumed issue ${crypto.randomUUID()}`
  const serverFunction = await builtServerFunction(SEND_ISSUE_FUNCTION)
  const sendPath = `${SERVER_FUNCTION_PATH}${serverFunction.id}`
  const issueFor = async (recipient: string) => {
    const emails = await getSentEmails({ recipient, request })

    return emails.filter((email) => email.subject === subject)
  }

  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.NEWSLETTER.COMPOSE)
  await page.getByLabel(composeMessages.form.subject).fill(subject)
  await page.getByLabel(composeMessages.form.body).fill("What shipped this week.")

  const stopped = page.waitForRequest((sent) => new URL(sent.url()).pathname === sendPath)
  await page.route(
    (url) => url.pathname === sendPath,
    (route) => route.abort("connectionfailed"),
    { times: 1 },
  )
  await page.getByRole("button", { name: composeMessages.form.send }).click()
  await page
    .getByRole("alertdialog", { name: composeMessages.confirm.title })
    .getByRole("button", { name: composeMessages.confirm.send })
    .click()
  await stopped
  await expect(page).toHaveURL(ROUTES.ADMIN.NEWSLETTER.COMPOSE)

  await appPage.open(ROUTES.ADMIN.NEWSLETTER.ISSUES)
  const row = page.getByRole("row").filter({ hasText: subject })
  await expect(row).toContainText(issues.status.sending)
  await expect(row.getByText(NOTHING_SENT)).toBeVisible()
  expect(await issueFor(reader.email)).toHaveLength(0)

  const resumed = page.waitForResponse((response) => new URL(response.url()).pathname === sendPath)
  await waitForHydration(row)
  await chooseRowAction({ item: issues.resume, menu: issues.menu.replace("{subject}", subject), row })
  const resumedResponse = await resumed
  expect(resumedResponse.ok()).toBe(true)
  await expect(row).toContainText(issues.status.sent)
  await expect(row.getByRole("button", { name: issues.menu.replace("{subject}", subject) })).toHaveCount(0)

  await expect
    .poll(async () => {
      const received = await issueFor(reader.email)

      return received.length
    })
    .toBe(1)
  expect(await issueFor(formulaReader.email)).toHaveLength(0)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(row).toContainText(issues.status.sent)
  expect(await issueFor(reader.email)).toHaveLength(1)
})
