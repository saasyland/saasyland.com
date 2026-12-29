import type { APIRequestContext, Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { User } from "~/src/modules/user/user.types"

import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { expectVerificationEmail, getSentEmails, latestEmail, linkTo } from "~/e2e/fixtures/emails"
import { signInWithUnconfirmedGitHub } from "~/e2e/fixtures/github"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import cardMessages from "~/messages/de-DE/components.custom.newsletter-card.json" with { type: "json" }
import formMessages from "~/messages/en-US/components.custom.newsletter-form.json" with { type: "json" }
import errors from "~/messages/en-US/errors.json" with { type: "json" }
import confirmMessages from "~/messages/en-US/pages.newsletter.confirm.json" with { type: "json" }
import unsubscribeMessages from "~/messages/en-US/pages.newsletter.unsubscribe.json" with { type: "json" }
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const SIGN_UP_RESPONSE = {
  ACCEPTED: "accepted",
  REFUSED: "refused",
} as const

type SignUpResponse = (typeof SIGN_UP_RESPONSE)[keyof typeof SIGN_UP_RESPONSE]

const ATTEMPTS_PAST_THE_LIMIT = 10
const SETTINGS_LOCALE = I18N.SUPPORTED_LOCALE.DE_DE

const subscriberRow = async ({ email, request }: { readonly email: User["select"]["email"]; readonly request: APIRequestContext }) => {
  const response = await request.get("/__test/newsletter", { params: { email } })
  expect(response.ok()).toBe(true)

  return e2eZodSchemas.subscriber.nullable().parse(await response.json())
}

const readSubscriber = async ({ email, request }: { readonly email: User["select"]["email"]; readonly request: APIRequestContext }) => {
  const subscriber = await subscriberRow({ email, request })
  assert.ok(subscriber, `${email} has no newsletter row`)

  return subscriber
}

const confirmationEmails = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<number> => {
  const emails = await getSentEmails({ recipient, request })

  return emails.filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION}/`))
    .length
}

const ownerNotifications = async ({
  email,
  request,
}: {
  readonly email: User["select"]["email"]
  readonly request: APIRequestContext
}): Promise<number> => {
  const emails = await getSentEmails({ recipient: CONTACT_EMAIL, request })

  return emails.filter(({ html }) => html.includes(email)).length
}

const latestConfirmationLink = async ({
  expected,
  recipient,
  request,
}: {
  readonly expected: number
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const { html } = await latestEmail({
    expectedCount: expected,
    purpose: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION,
    recipient,
    request,
  })

  return linkTo({ html, path: ROUTES.NEWSLETTER.CONFIRM })
}

const signUpFromFooter = async ({
  appPage,
  email,
  page,
}: {
  readonly appPage: BasePage
  readonly email: User["select"]["email"]
  readonly page: Page
}): Promise<SignUpResponse> => {
  await appPage.open(ROUTES.NEWSLETTER.UNSUBSCRIBE)
  const footer = page.getByRole("contentinfo")
  await waitForHydration(footer.locator("form"))
  await footer.getByRole("textbox", { exact: true, name: formMessages.label }).fill(email)
  await footer.getByRole("button", { exact: true, name: formMessages.button }).click()
  const accepted = page.getByText(formMessages.confirmationSent, { exact: true })
  const refused = page.getByText(errors.codes.TOO_MANY_REQUESTS, { exact: true })
  await expect(accepted.or(refused)).toBeVisible()

  return (await refused.isVisible()) ? SIGN_UP_RESPONSE.REFUSED : SIGN_UP_RESPONSE.ACCEPTED
}

const pressOnPage = async ({
  action,
  appPage,
  page,
  url,
}: {
  readonly action: string
  readonly appPage: BasePage
  readonly page: Page
  readonly url: URL
}): Promise<void> => {
  await appPage.open(url.toString())
  await page.getByRole("button", { exact: true, name: action }).click()
}

const expectHeading = async ({ name, page }: { readonly name: string; readonly page: Page }): Promise<void> => {
  await expect(page.getByRole("heading", { exact: true, level: 1, name })).toBeVisible()
}

const openEmailedLink = async ({
  appPage,
  page,
  prompt,
  url,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly prompt: string
  readonly url: URL
}): Promise<void> => {
  const response = await page.goto(url.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  expect(await response?.text()).toContain(prompt)
  await appPage.waitForAppReady()
}

const expectAnswered = async ({
  page,
  pathname,
  status,
}: {
  readonly page: Page
  readonly pathname: string
  readonly status: string
}): Promise<void> => {
  await expect(page).toHaveURL(
    (url) => url.pathname === pathname && url.searchParams.get("status") === status && !url.searchParams.get("token"),
  )
}

const refresh = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const openSettings = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }) => {
  await appPage.open(`/${SETTINGS_LOCALE}${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.PREFERENCES}`)
  const buildLog = page.getByRole("switch", { exact: true, name: cardMessages.label })
  const label = page.locator("label").filter({ has: buildLog })
  await waitForHydration(label)

  return { buildLog, label }
}

test("localized newsletter signup, confirmation and unsubscribe survive hydration and refresh", async ({
  appPage,
  landingPage,
  page,
  request,
}) => {
  const email = `newsletter.${crypto.randomUUID()}@example.test`

  const confirmationUrl = await test.step("sign up from the Polish footer and get the confirmation in Polish", async () => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await landingPage.goto("/pl-PL")
    const footer = page.getByRole("contentinfo")
    const emailField = footer.getByRole("textbox", { exact: true, name: "Adres e-mail" })
    await emailField.scrollIntoViewIfNeeded()
    await expect(emailField).toBeEditable()
    await emailField.fill(email)
    await footer.getByRole("button", { exact: true, name: "Zapisz się" }).click()
    const confirmation = await latestEmail({
      expectedCount: 1,
      purpose: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION,
      recipient: email,
      request,
    })
    expect(await getSentEmails({ recipient: email, request })).toHaveLength(1)
    expect(confirmation.subject).toBe("Jedno kliknięcie i jesteś z nami")
    expect(confirmation.html).toContain('lang="pl-PL"')
    const link = linkTo({ html: confirmation.html, path: ROUTES.NEWSLETTER.CONFIRM })
    expect(link.origin).toBe(new URL(page.url()).origin)
    expect(link.pathname).toBe("/pl-PL/newsletter/confirm")
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING })

    return link
  })

  await test.step("open the link and confirm, which tells the owner once", async () => {
    await openEmailedLink({ appPage, page, prompt: "Jeszcze jedno kliknięcie.", url: confirmationUrl })
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING })
    await page.getByRole("button", { exact: true, name: "Potwierdź zapis" }).click()
    await expectHeading({ name: "Jesteś z nami.", page })
    await expectAnswered({ page, pathname: "/pl-PL/newsletter/confirm", status: NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.CONFIRMED })
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED })
    await expect.poll(() => ownerNotifications({ email, request })).toBe(1)
  })

  await test.step("refresh the page and use the link again, and nothing changes", async () => {
    await refresh({ appPage, page })
    await expectHeading({ name: "Jesteś z nami.", page })
    expect(await ownerNotifications({ email, request })).toBe(1)

    await pressOnPage({ action: "Potwierdź zapis", appPage, page, url: confirmationUrl })
    await expectHeading({ name: "Ten link jest już zużyty.", page })
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED })
    expect(await ownerNotifications({ email, request })).toBe(1)
  })

  const unsubscribed = await test.step("open the unsubscribe link and leave the list", async () => {
    const subscribed = await readSubscriber({ email, request })
    const unsubscribeUrl = new URL("/pl-PL/newsletter/unsubscribe", confirmationUrl.origin)
    unsubscribeUrl.searchParams.set("token", subscribed.unsubscribeToken)
    await openEmailedLink({ appPage, page, prompt: "Zrezygnować z dziennika prac?", url: unsubscribeUrl })
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED })
    await page.getByRole("button", { exact: true, name: "Wypisz się" }).click()
    await expectHeading({ name: "Wypisano Cię z listy.", page })
    await expectAnswered({ page, pathname: "/pl-PL/newsletter/unsubscribe", status: NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.SUCCESS })
    const subscriber = await readSubscriber({ email, request })
    expect(subscriber.status).toBe(NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED)
    expect(subscriber.unsubscribedAt).not.toBeNull()

    return subscriber
  })

  await test.step("refresh the page, and nothing changes", async () => {
    await refresh({ appPage, page })
    await expectHeading({ name: "Wypisano Cię z listy.", page })
    expect(await readSubscriber({ email, request })).toEqual(unsubscribed)
    expect(await ownerNotifications({ email, request })).toBe(1)
  })
})

for (const { path, heading } of [
  { heading: "That link is spent.", path: ROUTES.NEWSLETTER.CONFIRM },
  { heading: "Ten link jest już zużyty.", path: "/pl-PL/newsletter/confirm?token=invalid" },
  { heading: "We could not unsubscribe this address.", path: ROUTES.NEWSLETTER.UNSUBSCRIBE },
  { heading: "Nie udało się wypisać tego adresu.", path: "/pl-PL/newsletter/unsubscribe?token=invalid" },
]) {
  test(path, async ({ appPage, page }) => {
    const response = await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    expect(await response?.text()).toContain(heading)
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading", { exact: true, level: 1, name: heading })).toBeVisible()
  })
}

test("an unsubscribed reader who signs up again gets a new confirmation email and is on the list again once they confirm it", async ({
  appPage,
  page,
  request,
}) => {
  const email = `newsletter-again.${crypto.randomUUID()}@example.test`
  await page.setExtraHTTPHeaders(clientHeaders())

  const first = await test.step("sign up and confirm", async () => {
    expect(await signUpFromFooter({ appPage, email, page })).toBe(SIGN_UP_RESPONSE.ACCEPTED)
    const link = await latestConfirmationLink({ expected: 1, recipient: email, request })
    await pressOnPage({ action: confirmMessages.prompt.action, appPage, page, url: link })
    await expectHeading({ name: confirmMessages.confirmed.title, page })

    return link
  })

  const { unsubscribedAt } = await test.step("unsubscribe", async () => {
    const subscriber = await readSubscriber({ email, request })
    const unsubscribeUrl = new URL(ROUTES.NEWSLETTER.UNSUBSCRIBE, first.origin)
    unsubscribeUrl.searchParams.set("token", subscriber.unsubscribeToken)
    await pressOnPage({ action: unsubscribeMessages.prompt.action, appPage, page, url: unsubscribeUrl })
    await expectHeading({ name: unsubscribeMessages.success.title, page })
    const unsubscribed = await readSubscriber({ email, request })
    expect(unsubscribed.status).toBe(NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED)

    return unsubscribed
  })

  const second = await test.step("sign up again, after which the first link is spent", async () => {
    expect(await signUpFromFooter({ appPage, email, page })).toBe(SIGN_UP_RESPONSE.ACCEPTED)
    const link = await latestConfirmationLink({ expected: 2, recipient: email, request })
    expect(link.searchParams.get("token")).not.toBe(first.searchParams.get("token"))
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING, unsubscribedAt })
    await pressOnPage({ action: confirmMessages.prompt.action, appPage, page, url: first })
    await expectHeading({ name: confirmMessages.expired.title, page })
    expect(await readSubscriber({ email, request })).toMatchObject({ status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING })

    return link
  })

  await test.step("confirm with the new link and be on the list again", async () => {
    await pressOnPage({ action: confirmMessages.prompt.action, appPage, page, url: second })
    await expectHeading({ name: confirmMessages.confirmed.title, page })
    expect(await readSubscriber({ email, request })).toMatchObject({
      status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
      unsubscribedAt: null,
    })
    await expect.poll(() => ownerNotifications({ email, request })).toBe(2)
  })
})

test("sign-ups from one client address past the limit are refused and send nothing, while another client address still signs up", async ({
  appPage,
  page,
  request,
}) => {
  const answers: { readonly answer: SignUpResponse; readonly email: User["select"]["email"] }[] = []
  await page.setExtraHTTPHeaders(clientHeaders())
  for (let attempt = 0; attempt < ATTEMPTS_PAST_THE_LIMIT && answers.at(-1)?.answer !== SIGN_UP_RESPONSE.REFUSED; attempt += 1) {
    const email = `newsletter-limit.${crypto.randomUUID()}@example.test`
    answers.push({ answer: await signUpFromFooter({ appPage, email, page }), email })
  }

  const refused = answers.at(-1)
  assert.ok(refused)
  expect(answers.at(0)?.answer).toBe(SIGN_UP_RESPONSE.ACCEPTED)
  expect(refused.answer).toBe(SIGN_UP_RESPONSE.REFUSED)
  for (const { email } of answers.slice(0, -1)) {
    await expect.poll(() => confirmationEmails({ recipient: email, request })).toBe(1)
  }

  const { email } = refused
  expect(await confirmationEmails({ recipient: email, request })).toBe(0)
  expect(await subscriberRow({ email, request })).toBeNull()

  await page.setExtraHTTPHeaders(clientHeaders())
  expect(await signUpFromFooter({ appPage, email, page })).toBe(SIGN_UP_RESPONSE.ACCEPTED)
  await expect.poll(() => confirmationEmails({ recipient: email, request })).toBe(1)
})

test("a signed-in customer turns the build log on and off from the settings in the page's language once the address is confirmed", async ({
  appPage,
  authPage,
  page,
  request,
}) => {
  const email = `newsletter-app.${crypto.randomUUID()}@example.test`

  await test.step("the switch is off limits until the address is confirmed", async () => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await signInWithUnconfirmedGitHub({ authPage, email, page })
    const { buildLog } = await openSettings({ appPage, page })
    await expect(page.getByRole("heading", { exact: true, level: 3, name: cardMessages.title })).toBeVisible()
    await expect(buildLog).toBeDisabled()
    await expect(buildLog).toHaveAccessibleDescription(cardMessages.unconfirmed)
    const link = await expectVerificationEmail({ recipient: email, request })
    await appPage.open(link.toString())
  })

  await test.step("turn the build log on, without a confirmation email", async () => {
    const { buildLog, label } = await openSettings({ appPage, page })
    await expect(buildLog).not.toBeChecked()
    await expect(buildLog).toHaveAccessibleDescription(cardMessages.delivery)
    await label.click()
    await expect(page.getByText(cardMessages.subscribed, { exact: true })).toBeVisible()
    await expect(buildLog).toBeChecked()
    expect(await readSubscriber({ email, request })).toMatchObject({
      locale: SETTINGS_LOCALE,
      source: NEWSLETTER_SUBSCRIBER.SOURCE.APP,
      status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
      unsubscribedAt: null,
    })
    expect(await confirmationEmails({ recipient: email, request })).toBe(0)
  })

  await test.step("turn it off again", async () => {
    const { buildLog, label } = await openSettings({ appPage, page })
    await expect(buildLog).toBeChecked()
    await label.click()
    await expect(page.getByText(cardMessages.unsubscribed, { exact: true })).toBeVisible()
    await expect(buildLog).not.toBeChecked()
    const unsubscribed = await readSubscriber({ email, request })
    expect(unsubscribed.status).toBe(NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED)
    expect(unsubscribed.unsubscribedAt).not.toBeNull()
  })

  const off = await openSettings({ appPage, page })
  await expect(off.buildLog).not.toBeChecked()
  await expect(off.buildLog).toBeEnabled()
})
