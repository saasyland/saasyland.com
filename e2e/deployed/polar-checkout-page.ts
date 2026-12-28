import { type FrameLocator, type Locator, type Page, expect } from "@playwright/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { User } from "~/src/modules/user/user.types"

import { checkoutOverlayFrame } from "~/e2e/fixtures/polar-checkout"
import { APP_NAME } from "~/src/presentation/branding"

export const POLAR_SANDBOX_CHECKOUT = /^https:\/\/sandbox\.polar\.sh\/checkout\//u

const POLAR_SANDBOX_PAYMENT = /^https:\/\/sandbox-api\.polar\.sh\/v1\/checkouts\/client\/[^/]+\/confirm$/u

const TEST_CARD = { cvc: "123", number: "4242 4242 4242 4242" } as const
const CARD_VALID_FOR_YEARS = 5
const TWO_DIGITS = 100
const BILLING_COUNTRY = "Poland"
const SUBMIT_TIMEOUT_MS = 5000
const ANSWER_TIMEOUT_MS = 30_000
const PAYMENT_TIMEOUT_MS = 60_000
const CONSENT_LABEL = new RegExp(`^I ask ${APP_NAME} to supply my purchase immediately`, "u")

const expiry = (): string => `12 / ${String((new Date().getFullYear() + CARD_VALID_FOR_YEARS) % TWO_DIGITS).padStart(2, "0")}`

export class PolarCheckoutPage {
  private readonly checkout: FrameLocator
  private readonly page: Page

  public constructor(page: Page) {
    this.checkout = checkoutOverlayFrame(page)
    this.page = page
  }

  public async pay({ email, name }: Pick<User["select"], "email" | "name">): Promise<void> {
    const card = this.checkout.locator('iframe[title="Secure payment input frame"]:not([aria-hidden="true"])').contentFrame()

    await expect(this.checkout.getByRole("textbox", { name: "Email" })).toHaveValue(email)
    if ((await this.billingCountry().innerText()) !== BILLING_COUNTRY) {
      await this.billingCountry().click()
      await this.page.keyboard.type(BILLING_COUNTRY)
      await this.checkout.getByRole("option", { exact: true, name: BILLING_COUNTRY }).click()
    }

    await expect(this.billingCountry()).toHaveText(BILLING_COUNTRY)
    await card.getByRole("textbox", { name: "Card number" }).fill(TEST_CARD.number)
    await card.getByRole("textbox", { name: /^Expiration/u }).fill(expiry())
    await card.getByRole("textbox", { name: "Security code" }).fill(TEST_CARD.cvc)
    await this.checkout.getByRole("textbox", { name: "Cardholder name" }).fill(name)
    const consent = this.checkout.getByRole("checkbox", { name: CONSENT_LABEL })
    await expect(consent).not.toBeChecked()
    await expect(async () => {
      await consent.check({ timeout: SUBMIT_TIMEOUT_MS })
    }).toPass({ timeout: PAYMENT_TIMEOUT_MS })
    // Polar refuses payments during address updates: https://github.com/polarsource/polar/pull/18138
    await expect(async () => {
      const [payment] = await Promise.all([
        this.page.waitForResponse(POLAR_SANDBOX_PAYMENT, { timeout: ANSWER_TIMEOUT_MS }),
        this.checkout.getByRole("button", { name: "Pay now" }).click({ timeout: SUBMIT_TIMEOUT_MS }),
      ])
      expect(payment.status()).toBe(HTTP.STATUS.OK)
    }).toPass({ timeout: PAYMENT_TIMEOUT_MS })
  }

  private billingCountry(): Locator {
    return this.checkout.getByRole("combobox").last()
  }
}
