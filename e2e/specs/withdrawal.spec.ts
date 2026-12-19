import type { APIRequestContext, Locator, Page } from "@playwright/test"
import * as zod from "zod"

import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_COURSE, TEST_LESSONS } from "~/e2e/data/courses"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, test } from "~/e2e/fixtures/auth"
import { expectVerificationEmail, getSentEmails, latestEmail } from "~/e2e/fixtures/emails"
import { buyLicense } from "~/e2e/fixtures/license"
import { builtServerFunction } from "~/e2e/fixtures/server-functions"
import { expectPurchaseConfirmation, expectWithdrawalAcknowledgement, expectWithdrawalNotification } from "~/e2e/fixtures/license-emails"
import type { AuthPage } from "~/e2e/pages"
import type { BasePage } from "~/e2e/pages/base-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { WITHDRAWAL_EMAIL_PURPOSE } from "~/src/modules/withdrawal/withdrawal.constants"
import notificationMessages from "~/messages/en-US/emails.withdrawal-notification-email.json" with { type: "json" }
import polishAcknowledgementMessages from "~/messages/pl-PL/emails.withdrawal-acknowledgement-email.json" with { type: "json" }
import polishWithdrawalMessages from "~/messages/pl-PL/pages.withdrawal.json" with { type: "json" }
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const [admin] = TEST_ACCOUNTS
const BUYER_NAME = "Withdrawing Buyer"
const SIGN_UP_PASSWORD = "StrongPassword123!"
const ORDER_REFERENCE = /Order (?<reference>[^\s<]+)\s·/u

const [preview, , paid] = TEST_LESSONS
const NOT_USED_YET =
  /^You asked for immediate supply at checkout, so the right of withdrawal ended when your licence key was issued\. You have not used the purchase yet, so a withdrawal until .+ still gets you a full refund under the Refund Policy\.$/u
const USED_IN_A_LESSON =
  /^You asked for immediate supply at checkout, so the right of withdrawal ended when your licence key was issued, and you first used the purchase on (?<date>.+), when you opened a paid lesson\. You can still send a withdrawal statement, and we will reply\.$/u
const ANY_SPACE = /\s/gu

const sessionSchema = zod.object({ user: zod.object({ id: zod.string() }) })

const DATE_TIME = new Intl.DateTimeFormat(I18N.DEFAULT_LOCALE, {
  ...I18N.FORMATS.dateTime.date,
  ...I18N.FORMATS.dateTime.time,
  timeZone: I18N.DEFAULT_TIMEZONE,
})

const printedAs = (value: Date): string => DATE_TIME.format(value).replaceAll(ANY_SPACE, " ")

const useOwnRateLimit = async (page: Page): Promise<string> => {
  const id = crypto.randomUUID()
  await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
  return id
}

const signUpBuyer = async ({ authPage, page, request }: { authPage: AuthPage; page: Page; request: APIRequestContext }) => {
  const id = await useOwnRateLimit(page)
  const email = `withdrawal.${id}@example.test`
  await authPage.gotoSignUp()
  await authPage.nameField().fill(BUYER_NAME)
  await authPage.emailField().fill(email)
  await authPage.signUpPasswordField().fill(SIGN_UP_PASSWORD)
  await authPage.signUpSubmitButton().click()
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  await page.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).not.toHaveURL(/\/auth\//u)
  const session = sessionSchema.parse(await (await page.request.get("/api/auth/get-session")).json())

  return { email, userId: session.user.id }
}

const purchaseLinks = async ({ email, request }: { readonly email: string; readonly request: APIRequestContext }) => {
  const confirmation = await expectPurchaseConfirmation({ request, recipient: email })
  const reference = ORDER_REFERENCE.exec(confirmation)?.groups?.["reference"]
  const withdrawal = [...confirmation.matchAll(/href="([^"]+)"/gu)]
    .map(([, href]) => new URL((href ?? "").replaceAll("&amp;", "&")))
    .find(({ pathname }) => pathname === ROUTES.WITHDRAWAL)
  if (reference === undefined || withdrawal === undefined) {
    throw new Error("The purchase confirmation names no order or links no withdrawal function")
  }

  return { reference, withdrawal }
}

const statementForm = (page: Page) => page.locator("form").filter({ has: page.getByRole("button", { name: "Confirm withdrawal" }) })

const expectAccessible = async (page: Page): Promise<void> => {
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme })
    expect(await accessibilityViolations(page)).toEqual([])
  }
}

const withdrawalCard = (page: Page) =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { level: 2, name: "Withdrawal" }) })

const visit = async ({ appPage, page, path }: { readonly appPage: BasePage; readonly page: Page; readonly path: string }): Promise<void> => {
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const expectLesson = async ({ lesson, page }: { readonly lesson: (typeof TEST_LESSONS)[number]; readonly page: Page }): Promise<void> => {
  await expect(page.getByRole("heading", { level: 1, name: lesson.title["en-US"] })).toBeVisible()
  await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible()
}

const openLesson = async ({ appPage, lesson, page }: { readonly appPage: BasePage; readonly lesson: (typeof TEST_LESSONS)[number]; readonly page: Page }): Promise<void> => {
  await visit({ appPage, page, path: `${ROUTES.COURSES}/${TEST_COURSE.slug}/${lesson.slug}` })
  await expectLesson({ page, lesson })
}

const restOnLessonLink = async ({ appPage, lesson, page }: { readonly appPage: BasePage; readonly lesson: (typeof TEST_LESSONS)[number]; readonly page: Page }): Promise<Locator> => {
  const link = page.locator("#lesson-sidebar").getByRole("link", { name: lesson.title["en-US"] })
  const { id } = await builtServerFunction("getLesson")
  await appPage.waitForHydration(link)
  const preloaded = page.waitForResponse((response) => response.url().includes(id) && response.url().includes(lesson.slug) && response.ok())
  await link.hover()
  await (await preloaded).finished()
  expect(page.url()).not.toContain(lesson.slug)
  return link
}

const openWithdrawalPage = async ({ appPage, page, url }: { readonly appPage: BasePage; readonly page: Page; readonly url: string }): Promise<void> => {
  await page.goto(url, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await appPage.waitForHydration(statementForm(page))
}

test.describe("withdrawal function", () => {
  test("a signed-out buyer withdraws through the link in the purchase confirmation and gets the acknowledgement by email, and replies reach the right person", async ({
    appPage,
    authPage,
    context,
    page,
    request,
  }) => {
    const { email, userId } = await signUpBuyer({ authPage, page, request })
    await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    const { reference, withdrawal } = await purchaseLinks({ request, email })
    await context.clearCookies()

    await openWithdrawalPage({ appPage, page, url: withdrawal.toString() })
    await expect(page.getByRole("heading", { level: 1, name: "Withdraw from a contract" })).toBeVisible()
    await expectAccessible(page)
    const form = statementForm(page)
    await form.getByRole("textbox", { name: "Your name" }).fill(BUYER_NAME)
    await form.getByRole("textbox", { name: "Email for the acknowledgement" }).fill(email)
    await form.getByRole("textbox", { name: "Order number" }).fill(reference)
    await form.getByRole("button", { name: "Confirm withdrawal" }).click()

    const receipt = page.getByRole("heading", { level: 3, name: "We received your withdrawal" })
    await expect(receipt).toBeFocused()
    await expect(page.getByText(/^We received your withdrawal statement on .+ UTC\.$/u)).toBeVisible()
    await expect(page.getByText(`We emailed the acknowledgement of receipt, with this statement and the date and time of its submission, to ${email}.`)).toBeVisible()
    await expect(page.getByRole("definition").filter({ hasText: reference })).toBeVisible()
    await expectAccessible(page)

    const acknowledgement = await expectWithdrawalAcknowledgement({ request, recipient: email })
    for (const value of [BUYER_NAME, reference, email, "I hereby give notice that I withdraw from my contract for the purchase identified below.", "UTC"]) {
      expect(acknowledgement).toContain(value)
    }
    const notification = await expectWithdrawalNotification({ request, recipient: CONTACT_EMAIL, reference })
    expect(notification).toContain("Active Core licence")
    expect(notification).toContain("The order number and email address, without signing in")
    expect(notification).toContain(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`)

    expect(new Set((await getSentEmails({ request, recipient: email })).flatMap(({ replyTo }) => replyTo))).toStrictEqual(new Set([CONTACT_EMAIL]))
    const notificationReplies = (await getSentEmails({ request, recipient: CONTACT_EMAIL }))
      .filter(({ html, idempotencyKey }) => idempotencyKey.startsWith(`${WITHDRAWAL_EMAIL_PURPOSE.WITHDRAWAL_NOTIFICATION}/`) && html.includes(reference))
      .map(({ replyTo }) => replyTo)
    expect(notificationReplies).toStrictEqual([[email]])
  })

  test("a signed-in buyer withdraws from the licence page with the account's details filled in, and the admin sees the statement", async ({
    appPage,
    authPage,
    context,
    page,
    request,
  }) => {
    const { email, userId } = await signUpBuyer({ authPage, page, request })
    await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })
    await page.goto(ROUTES.APP.LICENSE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    const card = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { level: 2, name: "Withdrawal" }) })
    await expect(card.getByText(/^Complete licence\s· order .+\s· bought on /u)).toBeVisible()
    await expect(card.getByText(/^You asked for immediate supply at checkout, so the right of withdrawal ended/u)).toBeVisible()
    await appPage.waitForHydration(card)
    await card.getByRole("button", { name: "Withdraw from contract here" }).click()

    const dialog = page.getByRole("dialog", { name: "Online withdrawal statement" })
    await expect(dialog.getByRole("textbox", { name: "Your name" })).toHaveValue(BUYER_NAME)
    await expect(dialog.getByRole("textbox", { name: "Email for the acknowledgement" })).toHaveValue(email)
    const reference = await dialog.getByRole("textbox", { name: "Order number" }).inputValue()
    expect(reference).not.toBe("")
    await expectAccessible(page)
    await dialog.getByRole("button", { name: "Confirm withdrawal" }).click()

    await expect(dialog.getByRole("heading", { level: 3, name: "We received your withdrawal" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(card.getByRole("status")).toHaveText(/^We received your withdrawal statement on .+ UTC\. We will reply by email\.$/u)

    expect(await expectWithdrawalAcknowledgement({ request, recipient: email })).toContain(reference)
    expect(await expectWithdrawalNotification({ request, recipient: CONTACT_EMAIL, reference })).toContain("Their signed-in account")

    await context.clearCookies()
    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(/\/admin\/?$/u)
    await page.goto(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const statements = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { name: "Withdrawal statements" }) })
    await expect(statements.getByText(/^Received /u)).toBeVisible()
    await expect(statements.getByRole("definition").filter({ hasText: "The signed-in account" })).toBeVisible()
    await expect(statements.getByRole("definition").filter({ hasText: /^Refundable\. The buyer consented to immediate delivery/u })).toBeVisible()
    await expect(statements.getByRole("definition").filter({ hasText: /^Emailed / })).toBeVisible()
  })

  test("a buyer who opens a paid lesson has used the purchase from that moment, and neither a free preview nor a pointer resting on the paid lesson's link counts", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpBuyer({ authPage, page, request })
    await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })

    await openLesson({ appPage, page, lesson: preview })
    await restOnLessonLink({ appPage, page, lesson: paid })
    await visit({ appPage, page, path: ROUTES.APP.LICENSE })
    await expect(withdrawalCard(page).getByText(NOT_USED_YET)).toBeVisible()

    await openLesson({ appPage, page, lesson: preview })
    const link = await restOnLessonLink({ appPage, page, lesson: paid })
    const openedFrom = new Date()
    await link.click()
    await expectLesson({ page, lesson: paid })
    await expect(page.locator("video")).toHaveCount(1)
    const openedUntil = new Date()
    await visit({ appPage, page, path: ROUTES.APP.LICENSE })

    const terms = withdrawalCard(page).getByText(USED_IN_A_LESSON)
    await expect(terms).toBeVisible()
    const printed = USED_IN_A_LESSON.exec((await terms.textContent()) ?? "")?.groups?.["date"]?.replaceAll(ANY_SPACE, " ")
    expect([printedAs(openedFrom), printedAs(openedUntil)]).toContain(printed)
  })

  test("a statement whose order number and email address match no licence is still acknowledged, and the contact address is asked to find the order by hand", async ({
    appPage,
    page,
    request,
  }) => {
    await useOwnRateLimit(page)
    const email = `unmatched.${crypto.randomUUID()}@example.test`
    const reference = `ORD-${crypto.randomUUID().slice(0, 8)}`
    await openWithdrawalPage({ appPage, page, url: ROUTES.WITHDRAWAL })
    const form = statementForm(page)
    await form.getByRole("textbox", { name: "Your name" }).fill(BUYER_NAME)
    await form.getByRole("textbox", { name: "Email for the acknowledgement" }).fill(email)
    await form.getByRole("textbox", { name: "Order number" }).fill(reference)
    await form.getByRole("button", { name: "Confirm withdrawal" }).click()

    await expect(page.getByRole("heading", { level: 3, name: "We received your withdrawal" })).toBeFocused()
    await expect(page.getByRole("definition").filter({ hasText: reference })).toBeVisible()
    const acknowledgement = await expectWithdrawalAcknowledgement({ request, recipient: email })
    expect(acknowledgement).toContain(reference)
    const notification = await expectWithdrawalNotification({ request, recipient: CONTACT_EMAIL, reference })
    expect(notification).toContain(notificationMessages.licence.unmatched)
    expect(notification).toContain(notificationMessages.eligibility.unmatched)
  })

  test("a statement sent from the Polish page gets its acknowledgement of receipt in Polish", async ({ appPage, page, request }) => {
    await useOwnRateLimit(page)
    const { form: labels, receipt } = polishWithdrawalMessages
    const email = `polish.${crypto.randomUUID()}@example.test`
    const reference = `ORD-${crypto.randomUUID().slice(0, 8)}`
    await page.goto(`/pl-PL${ROUTES.WITHDRAWAL}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: labels.confirm }) })
    await appPage.waitForHydration(form)
    await form.getByRole("textbox", { name: labels.name }).fill(BUYER_NAME)
    await form.getByRole("textbox", { name: labels.email }).fill(email)
    await form.getByRole("textbox", { name: labels.reference }).fill(reference)
    await form.getByRole("button", { name: labels.confirm }).click()

    await expect(page.getByRole("heading", { level: 3, name: receipt.title })).toBeFocused()
    const acknowledgement = await latestEmail({ request, recipient: email, purpose: WITHDRAWAL_EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT, expectedCount: 1 })
    expect(acknowledgement.subject).toBe(polishAcknowledgementMessages.subject)
    expect(acknowledgement.html).toContain('lang="pl-PL"')
    expect(acknowledgement.html).toContain(reference)
  })

  test("the footer of every page and the Refund Policy lead to the withdrawal function", async ({ appPage, page }) => {
    await page.goto(ROUTES.REFUNDS, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Withdraw from contract here" })).toHaveAttribute("href", ROUTES.WITHDRAWAL)
    const policy = page.getByRole("main").getByRole("link", { name: "Withdraw from contract here" })
    await appPage.waitForHydration(policy)
    await policy.click()

    await expect(page).toHaveURL(ROUTES.WITHDRAWAL)
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1, name: "Withdraw from a contract" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Confirm withdrawal" })).toBeVisible()
  })

  test("the sign-in page, the admin console and the customer workspace lead to the withdrawal function from the foot of each page", async ({
    appPage,
    authPage,
    page,
  }) => {
    const footLink = page.getByRole("link", { name: "Withdraw from contract here" })

    await authPage.gotoSignIn()
    await expect(footLink).toHaveAttribute("href", ROUTES.WITHDRAWAL)

    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(/\/admin\/?$/u)
    await expect(footLink).toHaveAttribute("href", ROUTES.WITHDRAWAL)

    await page.goto(ROUTES.APP.SETTINGS.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await appPage.waitForHydration(footLink)
    await footLink.click()

    await expect(page).toHaveURL(ROUTES.WITHDRAWAL)
    await expect(page.getByRole("heading", { level: 1, name: "Withdraw from a contract" })).toBeVisible()
  })
})
