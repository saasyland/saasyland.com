import type { APIRequestContext, Locator, Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { User } from "~/src/modules/user/user.types"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"

import { type TEST_LESSONS, TEST_PAID_LESSON, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { expectAccessibleInEveryColorScheme } from "~/e2e/fixtures/accessibility"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, signInAsAdmin, signedInUserId, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { expectVerificationEmail, getSentEmails, latestEmail } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation, expectWithdrawalAcknowledgement, expectWithdrawalNotification } from "~/e2e/fixtures/license-emails"
import { builtServerFunction, carries } from "~/e2e/fixtures/server-functions"
import { SIGN_UP_PASSWORD } from "~/e2e/fixtures/sign-up"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import notificationMessages from "~/messages/en-US/emails.withdrawal-notification-email.json" with { type: "json" }
import polishAcknowledgementMessages from "~/messages/pl-PL/emails.withdrawal-acknowledgement-email.json" with { type: "json" }
import polishWithdrawalMessages from "~/messages/pl-PL/pages.withdrawal.json" with { type: "json" }
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const BUYER_NAME = "Withdrawing Buyer"
const ORDER_REFERENCE = /Order (?<reference>[^\s<]+)\s·/u

const NOT_USED_YET =
  /^You asked for immediate supply at checkout, so the right of withdrawal ended when your licence key was issued\. You have not used the purchase yet, so a withdrawal until .+ still gets you a full refund under the Refund Policy\.$/u
const USED_IN_A_LESSON =
  /^You asked for immediate supply at checkout, so the right of withdrawal ended when your licence key was issued, and you first used the purchase on (?<date>.+), when you opened a paid lesson\. You can still send a withdrawal statement, and we will reply\.$/u
const ANY_SPACE = /\s/gu

const DATE_TIME = new Intl.DateTimeFormat(I18N.DEFAULT_LOCALE, {
  ...I18N.FORMATS.dateTime.date,
  ...I18N.FORMATS.dateTime.time,
  timeZone: I18N.DEFAULT_TIMEZONE,
})

const printedAs = (value: Date): string => DATE_TIME.format(value).replaceAll(ANY_SPACE, " ")

const signUpBuyer = async ({
  authPage,
  page,
  request,
}: {
  readonly authPage: AuthPage
  readonly page: Page
  readonly request: APIRequestContext
}) => {
  await page.setExtraHTTPHeaders(clientHeaders())
  const email = `withdrawal.${crypto.randomUUID()}@example.test`
  await authPage.gotoSignUp()
  await authPage.nameField().fill(BUYER_NAME)
  await authPage.emailField().fill(email)
  await authPage.signUpPasswordField().fill(SIGN_UP_PASSWORD)
  await authPage.signUpSubmitButton().click()
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  const link = await expectVerificationEmail({ recipient: email, request })
  await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).not.toHaveURL(/\/auth\//u)
  const userId = await signedInUserId(page)

  return { email, userId }
}

const purchaseLinks = async ({ email, request }: { readonly email: User["select"]["email"]; readonly request: APIRequestContext }) => {
  const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
  const { reference } = e2eZodSchemas.orderReference.parse(ORDER_REFERENCE.exec(confirmation)?.groups)
  const withdrawal = [...confirmation.matchAll(/href="(?<href>[^"]+)"/gu)]
    .map(({ groups }) => new URL((groups?.["href"] ?? "").replaceAll("&amp;", "&")))
    .find(({ pathname }) => pathname === ROUTES.WITHDRAWAL)
  assert.ok(withdrawal, "The purchase confirmation links no withdrawal function")

  return { reference, withdrawal }
}

const statementForm = (page: Page) => page.locator("form").filter({ has: page.getByRole("button", { name: "Confirm withdrawal" }) })

const withdrawalCard = (page: Page) => cardTitled({ page, title: "Withdrawal" })

const expectLesson = async ({ lesson, page }: { readonly lesson: (typeof TEST_LESSONS)[number]; readonly page: Page }): Promise<void> => {
  await expect(page.getByRole("heading", { level: 1, name: lesson.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
  await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible()
}

const openLesson = async ({
  appPage,
  lesson,
  page,
}: {
  readonly appPage: BasePage
  readonly lesson: (typeof TEST_LESSONS)[number]
  readonly page: Page
}): Promise<void> => {
  await appPage.open(testLessonPath(lesson.slug))
  await expectLesson({ lesson, page })
}

const restOnLessonLink = async ({
  lesson,
  page,
}: {
  readonly lesson: (typeof TEST_LESSONS)[number]
  readonly page: Page
}): Promise<Locator> => {
  const link = page.locator("#lesson-sidebar").getByRole("link", { name: lesson.title[I18N.SUPPORTED_LOCALE.EN_US] })
  const { id } = await builtServerFunction("getLesson")
  await waitForHydration(link)
  const preloaded = page.waitForResponse(
    (response) => response.url().includes(id) && carries({ marker: lesson.slug, request: response.request() }) && response.ok(),
  )
  await link.hover()
  const preload = await preloaded
  await preload.finished()
  await expect(page).not.toHaveURL(new RegExp(lesson.slug, "u"))

  return link
}

const sendStatement = async ({
  email,
  page,
  reference,
}: {
  readonly email: User["select"]["email"]
  readonly page: Page
  readonly reference: string
}): Promise<void> => {
  const form = statementForm(page)
  await form.getByRole("textbox", { name: "Your name" }).fill(BUYER_NAME)
  await form.getByRole("textbox", { name: "Email for the acknowledgement" }).fill(email)
  await form.getByRole("textbox", { name: "Order number" }).fill(reference)
  await form.getByRole("button", { name: "Confirm withdrawal" }).click()
  await expect(page.getByRole("heading", { level: 3, name: "We received your withdrawal" })).toBeFocused()
  await expect(page.getByRole("definition").filter({ hasText: reference })).toBeVisible()
}

const openWithdrawalPage = async ({
  appPage,
  page,
  url,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly url: string
}): Promise<void> => {
  await appPage.open(url)
  await waitForHydration(statementForm(page))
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
    await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const { reference, withdrawal } = await purchaseLinks({ email, request })
    await context.clearCookies()

    await test.step("open the link and send the statement", async () => {
      await openWithdrawalPage({ appPage, page, url: withdrawal.toString() })
      await expect(page.getByRole("heading", { level: 1, name: "Withdraw from a contract" })).toBeVisible()
      await expectAccessibleInEveryColorScheme(page)
      await sendStatement({ email, page, reference })
      await expect(page.getByText(/^We received your withdrawal statement on .+ UTC\.$/u)).toBeVisible()
      await expect(
        page.getByText(
          `We emailed the acknowledgement of receipt, with this statement and the date and time of its submission, to ${email}.`,
        ),
      ).toBeVisible()
      await expectAccessibleInEveryColorScheme(page)
    })

    await test.step("the buyer and the contact address each get their email", async () => {
      const acknowledgement = await expectWithdrawalAcknowledgement({ recipient: email, request })
      for (const value of [
        BUYER_NAME,
        reference,
        email,
        "I hereby give notice that I withdraw from my contract for the purchase identified below.",
        I18N.DEFAULT_TIMEZONE,
      ]) {
        expect(acknowledgement).toContain(value)
      }

      const notification = await expectWithdrawalNotification({ recipient: CONTACT_EMAIL, reference, request })
      expect(notification).toContain("Active Core licence")
      expect(notification).toContain("The order number and email address, without signing in")
      expect(notification).toContain(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`)
    })

    await test.step("a reply to either email reaches the other side", async () => {
      const emails = await getSentEmails({ recipient: email, request })
      expect(new Set(emails.flatMap(({ replyTo }) => replyTo))).toStrictEqual(new Set([CONTACT_EMAIL]))
      const notifications = await getSentEmails({ recipient: CONTACT_EMAIL, request })
      const notificationReplies = notifications
        .filter(
          ({ html, idempotencyKey }) =>
            idempotencyKey.startsWith(`${WITHDRAWAL.EMAIL_PURPOSE.WITHDRAWAL_NOTIFICATION}/`) && html.includes(reference),
        )
        .map(({ replyTo }) => replyTo)
      expect(notificationReplies).toStrictEqual([[email]])
    })
  })

  test("a signed-in buyer withdraws from the licence page with the account's details filled in, and the admin sees the statement", async ({
    appPage,
    authPage,
    context,
    page,
    request,
  }) => {
    const { email, userId } = await signUpBuyer({ authPage, page, request })
    await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })
    const card = withdrawalCard(page)
    const dialog = page.getByRole("dialog", { name: "Online withdrawal statement" })

    const reference = await test.step("open the statement on the licence page, already filled in", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await expect(card.getByText(/^Complete licence\s· order .+\s· bought on /u)).toBeVisible()
      await expect(card.getByText(/^You asked for immediate supply at checkout, so the right of withdrawal ended/u)).toBeVisible()
      await waitForHydration(card)
      await card.getByRole("button", { name: "Withdraw from contract here" }).click()

      await expect(dialog.getByRole("textbox", { name: "Your name" })).toHaveValue(BUYER_NAME)
      await expect(dialog.getByRole("textbox", { name: "Email for the acknowledgement" })).toHaveValue(email)
      const order = dialog.getByRole("textbox", { name: "Order number" })
      await expect(order).not.toHaveValue("")
      await expectAccessibleInEveryColorScheme(page)

      return order.inputValue()
    })

    await test.step("confirm it and get the acknowledgement on the page and by email", async () => {
      await dialog.getByRole("button", { name: "Confirm withdrawal" }).click()
      await expect(dialog.getByRole("heading", { level: 3, name: "We received your withdrawal" })).toBeVisible()
      await page.keyboard.press("Escape")
      await expect(dialog).toBeHidden()
      await expect(card.getByRole("status")).toHaveText(/^We received your withdrawal statement on .+ UTC\. We will reply by email\.$/u)

      expect(await expectWithdrawalAcknowledgement({ recipient: email, request })).toContain(reference)
      expect(await expectWithdrawalNotification({ recipient: CONTACT_EMAIL, reference, request })).toContain("Their signed-in account")
    })

    await test.step("the admin reads the statement on the buyer's profile", async () => {
      await context.clearCookies()
      await signInAsAdmin(page)
      await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`)
      const statements = cardTitled({ page, title: "Withdrawal statements" })
      await expect(statements.getByText(/^Received /u)).toBeVisible()
      for (const detail of ["The signed-in account", /^Refundable\. The buyer consented to immediate delivery/u, /^Emailed /u]) {
        await expect(statements.getByRole("definition").filter({ hasText: detail })).toBeVisible()
      }
    })
  })
})

test.describe("the right of withdrawal", () => {
  test("a buyer who opens a paid lesson has used the purchase from that moment, and neither a free preview nor a pointer resting on the paid lesson's link counts", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpBuyer({ authPage, page, request })
    await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })

    await openLesson({ appPage, lesson: TEST_PREVIEW_LESSON, page })
    await restOnLessonLink({ lesson: TEST_PAID_LESSON, page })
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(withdrawalCard(page).getByText(NOT_USED_YET)).toBeVisible()

    await openLesson({ appPage, lesson: TEST_PREVIEW_LESSON, page })
    const link = await restOnLessonLink({ lesson: TEST_PAID_LESSON, page })
    const openedFrom = new Date()
    await link.click()
    await expectLesson({ lesson: TEST_PAID_LESSON, page })
    await expect(page.locator("video")).toHaveCount(1)
    const openedUntil = new Date()
    await appPage.open(ROUTES.APP.LICENSE)

    const terms = withdrawalCard(page).getByText(USED_IN_A_LESSON)
    await expect(terms).toBeVisible()
    const printed = USED_IN_A_LESSON.exec((await terms.textContent()) ?? "")?.groups?.["date"]?.replaceAll(ANY_SPACE, " ")
    expect([printedAs(openedFrom), printedAs(openedUntil)]).toContain(printed)
  })
})

test.describe("a withdrawal statement without signing in", () => {
  test("a statement whose order number and email address match no licence is still acknowledged, and the contact address is asked to find the order by hand", async ({
    appPage,
    page,
    request,
  }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    const email = `unmatched.${crypto.randomUUID()}@example.test`
    const reference = `ORD-${crypto.randomUUID().slice(0, 8)}`
    await openWithdrawalPage({ appPage, page, url: ROUTES.WITHDRAWAL })
    await sendStatement({ email, page, reference })

    const acknowledgement = await expectWithdrawalAcknowledgement({ recipient: email, request })
    expect(acknowledgement).toContain(reference)
    const notification = await expectWithdrawalNotification({ recipient: CONTACT_EMAIL, reference, request })
    expect(notification).toContain(notificationMessages.licence.unmatched)
    expect(notification).toContain(notificationMessages.eligibility.unmatched)
  })

  test("a statement sent from the Polish page gets its acknowledgement of receipt in Polish", async ({ appPage, page, request }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    const { form: labels, receipt } = polishWithdrawalMessages
    const email = `polish.${crypto.randomUUID()}@example.test`
    const reference = `ORD-${crypto.randomUUID().slice(0, 8)}`
    await appPage.open(`/pl-PL${ROUTES.WITHDRAWAL}`)
    const form = page.locator("form").filter({ has: page.getByRole("button", { name: labels.confirm }) })
    await waitForHydration(form)
    await form.getByRole("textbox", { name: labels.name }).fill(BUYER_NAME)
    await form.getByRole("textbox", { name: labels.email }).fill(email)
    await form.getByRole("textbox", { name: labels.reference }).fill(reference)
    await form.getByRole("button", { name: labels.confirm }).click()

    await expect(page.getByRole("heading", { level: 3, name: receipt.title })).toBeFocused()
    const acknowledgement = await latestEmail({
      expectedCount: 1,
      purpose: WITHDRAWAL.EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT,
      recipient: email,
      request,
    })
    expect(acknowledgement.subject).toBe(polishAcknowledgementMessages.subject)
    expect(acknowledgement.html).toContain('lang="pl-PL"')
    expect(acknowledgement.html).toContain(reference)
  })
})

test.describe("the way to the withdrawal function", () => {
  test("the footer of every page and the Refund Policy lead to the withdrawal function", async ({ appPage, page }) => {
    await appPage.open(ROUTES.REFUNDS)

    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Withdraw from contract here" })).toHaveAttribute(
      "href",
      ROUTES.WITHDRAWAL,
    )
    const policy = page.getByRole("main").getByRole("link", { name: "Withdraw from contract here" })
    await waitForHydration(policy)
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

    await signInAsAdmin(page)
    await expect(footLink).toHaveAttribute("href", ROUTES.WITHDRAWAL)

    await appPage.open(ROUTES.APP.SETTINGS.INDEX)
    await waitForHydration(footLink)
    await footLink.click()

    await expect(page).toHaveURL(ROUTES.WITHDRAWAL)
    await expect(page.getByRole("heading", { level: 1, name: "Withdraw from a contract" })).toBeVisible()
  })
})
